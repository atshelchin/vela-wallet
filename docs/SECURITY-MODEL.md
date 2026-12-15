# Vela Wallet: security model

This is the one document a reviewer should read first. It says what Vela protects, whom it
trusts for what, what each defence guarantees and what it does not, where every override is,
and what is known to be open. Every claim cites the code or a test. Each citation is checked
mechanically on every pull request (`scripts/ci/check-doc-claims.mjs`): a path or symbol named
here that does not exist fails CI. That check proves the citation exists. It does not prove the
code does what the sentence says; that is the reader's job, and the reason the citations exist.

**Verified against commit `dff291256`** (branch `feat/multisig-account`, 2026-11-12), with the
final review's CI and documentation fixes on top of it (branch `final-docs-ci`; [§15](#15-document-changelog)).
Where this document and the code disagree, the code is right and this document has a bug. Please
[report it](../SECURITY.md).

**Updated for spec 111 (2026-12-06, branch `feat/slim-vela`).** Vela was slimmed after the
verification above: the iOS and Android apps, multisig (vaults, proposals, the genesis service and
mailbox, outside owners and the PeerConnect channel they used), the address book, the built-in dApp
browser, and the chain-data, exchange-rate and key-index services are gone. Vela ships the web wallet; the desktop app
went too (D9), and the Chrome extension built from it (D15).
A wallet's own record is now its Safe on Ethereum (activated by its first transaction there, paid by
the account); sign-in on a new device is address first ([§6.12](#612-sign-in-verification)).
Sections that existed only for removed features (§6.5, §6.14, §9) are kept as one-line stubs so the
numbering holds. Bare "§28"–"§41" references are to the security rounds of the former multisig
machines record, which is in git history. Release status (§1) and the gap list (§13) are as at the
stamp above unless a row says otherwise.

---

## Contents

1. [Scope and status](#1-scope-and-status)
2. [System overview](#2-system-overview)
3. [Assets](#3-assets)
4. [Trust assumptions](#4-trust-assumptions)
5. [Adversaries and outcomes](#5-adversaries-and-outcomes)
6. [Defences: guarantees and non-guarantees](#6-defences-guarantees-and-non-guarantees)
7. [Fail-open and "… anyway" inventory](#7-fail-open-and--anyway-inventory)
8. [Keys and accounts](#8-keys-and-accounts)
9. [The multisig model (removed)](#9-the-multisig-model-removed)
10. [Network and RPC](#10-network-and-rpc)
11. [Privacy](#11-privacy)
12. [Build and release verifiability](#12-build-and-release-verifiability)
13. [Known gaps and accepted risks](#13-known-gaps-and-accepted-risks)
14. [Disclosure and advisories](#14-disclosure-and-advisories)
15. [Document changelog](#15-document-changelog)

---

## 1. Scope and status

**What this covers.** The code in this repository at the commit above: the shared Rust core
(`rust/crates/vela-core`), the shell that renders it (the web wallet in
`app-web/vela-wallet`), the signing page
(retired in spec 111 B18; SignThis has its own repository), and the website's security-relevant parts (`app-web/getvela.app`:
the app-association files, headers, analytics). It describes the service Vela runs (the relay)
only as the wallet sees it. Their code is in other repositories (see [SECURITY.md](../SECURITY.md#scope)), and this
document makes no claim about their internals.

**Release status.**

| | State at this commit |
| --- | --- |
| Latest release | v0.9.8 (`main`). It predates every Round 21 and Round 22 change below: no SafeOp expiry, no `settlementGas` cap, no two-provider corroboration, no hold-to-confirm, no parent-Safe guard, no ERC-6492. A Vela account that owns another Safe is exposed to [VELA-2026-002](security/advisories/VELA-2026-002-parent-safe-authority.md) in v0.9.8. |
| This branch | 1,514 commits ahead of `main` at `dff291256`, then including the multisig feature (removed since, spec 111). **Not released.** Several links in the published pages (security.txt's `Policy`, the audits page, the whitepaper) point at files under `main` that exist only on this branch, so they 404 until it is merged ([hardening go-live](security/hardening.md#round-22-go-live-the-owner)). |
| Signing | Signatures are confirmed in SignThis (spec 111 B18); the trusted signing page (`sign.getvela.app`) is retired from the wallet and stays deployed only for a transition. See [§6.7](#67-where-a-signature-is-confirmed-signthis). |
| Audits | Vela's own code is not audited, and no audit is scheduled. The contracts it uses are; see [Audits & known issues](https://getvela.app/docs/security-audits). |

**Where the detail is.** Every decision summarised here, with its reasons and the proofs run, is
in [`docs/security/hardening.md`](security/hardening.md) (Rounds 21 and 22). The multisig
machines record (§28–§41 for the security rounds) was removed with multisig and is in git
history. The review that prompted Rounds 21–23 was an internal review of 2026-11-07; its items
are cited below as "review 1-6" and so on.

---

## 2. System overview

One Rust core makes every decision; each platform's shell renders what the core returns and
performs the I/O the core asks for (`docs/ARCHITECTURE.md`). The trust boundaries:

```text
                         ┌──────────────────────── the person's device ────────────────────────┐
                         │                                                                      │
  dApp (web page)  ─────▶│   Shell: web wallet                                                  │
  EIP-1193 / 6963,       │     │ renders views, runs effects (passkey, storage, HTTP)           │
  Vela Connect           │     ▼                                                                │
                         │   vela-core (Rust, compiled to wasm): clear                          │
                         │   signing, guards, fee rules, simulation verdicts, the activation    │
                         │   gate, sign-in checks, the SafeOp hash it lets a key sign           │
                         │     │                                   │                            │
                         │     │ challenge (a digest the core       │ hand-off (optional venue)  │
                         │     │ computed and checked)              ▼                            │
                         │     ▼                               Signing page (sign.getvela.app,  │
                         │   Authenticator ◀──────────────────  or opened from hashed bytes;    │
                         │   (platform passkey, phone over      one file, CSP default-src none) │
                         │    hybrid/caBLE, USB/NFC key)                                        │
                         └───────┬──────────────────────┬────────────────────────┬──────────────┘
                                 │ signed UserOperation  │ reads                  │ sign-in reads
                                 ▼                       ▼                        ▼
  RP ID "getvela.app" ─┐   Relay (bundler,         RPC pool (built-in and    Ethereum: the Safe's
  DNS, TLS             │   in-band fee)            public nodes, the          owners and passkey
  (the domain)         │      │                    person's node; two         configurations;
                       │      ▼                    providers per verdict;     Gnosis registry
                       │   EntryPoint v0.7 ─▶ Safe v1.4.1 ─▶ Safe4337Module   contract (older
                       │   passkey module ─▶ P-256 precompile 0x100           wallets, read only);
                       │                                                       Chainlink feeds
                       └─ decides which pages may use the passkeys
```

What crosses each boundary, and what checks it:

| Boundary | Crosses | Checked by |
| --- | --- | --- |
| dApp → shell | a JSON-RPC request | the core's request readers and guards ([§6](#6-defences-guarantees-and-non-guarantees)); nothing a dApp writes is a field the core trusts to choose a path |
| core → authenticator | a WebAuthn challenge | the core computes the digest itself and refuses to hash an operation that differs from the reviewed one (`signed_review::reviewed_safe_op_hash`, `signed_review::dapp_safe_op_hash`) |
| shell → signing page | a request; the page re-derives the digest | the page decodes with its own code and signs only its own digest; the core accepts only the digest it computed ([§6.7](#67-the-signing-page)) |
| device → relay | a signed UserOperation | the signature: the relay cannot change it. It can delay, refuse or time it ([§5](#5-adversaries-and-outcomes)) |
| device → RPC | reads | two independent providers for every read a verdict stands on ([§6.4](#64-two-provider-simulation-and-the-state-diff-guard)) |
| device → Ethereum | the activation check (`eth_getCode`, two independent providers' answers); at sign-in on a new device, the Safe's owners and passkey configurations | the keys: a key set read from Ethereum must make the address entered, and the assertion must verify under one of its keys ([§6.12](#612-sign-in-verification)); an undeployed Safe is built only from keys that make its address (`user_op::init_code_for_account`). The activation answers are a gate, not a key source: the core judges them (`activation::activation_from_answers`) — active needs two independent providers (or the wallet's own deploying operation, its events and code read through the wallet's own RPC — never the relay's receipt), and an error, no answer, a lone answer or a disagreement is never "active" — nor "not active" ([§6.16](#616-the-activation-gate)) |
| the domain → OS / browser | which pages (and, while the association files still list them, which apps) may use `getvela.app` passkeys | the WebAuthn RP ID rule and the association files ([§4](#4-trust-assumptions)); the domain itself is trusted |

---

## 3. Assets

| Asset | Where it lives | Lost if… |
| --- | --- | --- |
| Funds in a Vela account | a Safe v1.4.1 on each chain, counterfactual until its first transaction there | m of the account's current keys on that chain sign a transfer (m = 1 by default); on a chain where it is not deployed yet, m of its founding keys |
| The passkeys (P-256 private keys) | the person's authenticators; synced passkeys also in the Apple / Google / password-manager account | never leave the authenticator; a signature is obtained by asking the authenticator |
| The RP ID `getvela.app` and its domain | DNS, the registrar, TLS, `/.well-known/` files | whoever controls it can serve pages and app associations that ask any `getvela.app` passkey for a signature |
| Account configuration | the Safe on Ethereum once activated (its owners and each passkey's public key); for wallets created before spec 111, the Gnosis registry contract (public keys, credential ids, names, the address) | it is public by design; integrity matters, secrecy does not ([§6.12](#612-sign-in-verification)) |
| Privacy: address ↔ IP ↔ identity | every service request carries an IP; the relay sees operations | [§11](#11-privacy) |

---

## 4. Trust assumptions

One row per component. "Trusted for" is what the component can break if it is wrong or
hostile. "Not trusted for" is what the wallet checks itself.

| Component | Trusted for | Not trusted for |
| --- | --- | --- |
| **Contracts, per chain**: Safe v1.4.1 (`safe::SAFE_SINGLETON`, `safe::SAFE_PROXY_FACTORY`), Safe4337Module v0.3.0 (`safe::SAFE_4337_MODULE`), Safe passkey module v0.2.1 (`safe::WEBAUTHN_SIGNER`, `safe::WEBAUTHN_SIGNER_FACTORY`), EntryPoint v0.7 (`safe::ENTRY_POINT`), MultiSend, Multicall3 | executing exactly what was signed, verifying the passkey signature | — (they are unmodified and audited upstream; Vela holds no role on them) |
| **The P-256 precompile at `0x100`** (EIP-7951 / RIP-7212) | verifying every passkey signature; there is no fallback verifier | presence: a network is only added after a real signature check against it (`network_admin::P256_PRECOMPILE`) |
| **Ethereum mainnet as the wallet's record** (`safe_config::CONFIG_CHAIN_ID`, `activation::ACTIVATION_CHAIN_ID`) | the Safe deployed by the wallet's first transaction there holds its owners and passkey configurations, which every other network and every new device read | which keys founded the address: the record is read by `safe_config::record_step` — the current set is `getOwners()` + `getThreshold()` on chain 1, the founding set is accepted only if it derives the wallet's address; otherwise it is refused (`KeySetRefusal::{NotASafe, NotVelaSetup, FoundingMismatch}`) |
| **The Gnosis registry contract** (`registry_chain::REGISTRY`), read only, for wallets created before spec 111 | a durable public record of which keys founded which address | it holds no funds, and nothing new is written to it; a unit counts only if one of its members is the signing key and its members derive the address (`registry_chain::legacy_step`) |
| **Authenticators and sync providers** (iCloud Keychain, Google Password Manager, password managers, security keys) | keeping the private key secret; performing user verification on every signature | the content of the signature: the OS prompt names the RP ID only, never the transaction |
| **The domain `getvela.app`** (registrar, DNS, TLS) | deciding which pages and apps can use `getvela.app` passkeys | — (it is a single point of control; [§5](#5-adversaries-and-outcomes), [§8](#8-keys-and-accounts)) |
| **App associations** | which native apps may use `getvela.app` passkeys: **none.** Vela ships no native app since spec 111 (D8), and neither host serves `/.well-known/assetlinks.json` or `/.well-known/apple-app-site-association` any more (their routes and pins were removed; G28). No `/.well-known/webauthn` related-origins file is served. | a request for either file is answered 404, pinned by `app-web/getvela.app/e2e/routing.e2e.ts` and `app-web/vela-wallet/e2e/pay-link.e2e.ts`; until the site is redeployed, production still serves the old files (owner item, G28); test builds use their own RP ID (`service_defaults::relying_party_id`, [hardening §6](security/hardening.md#6-test-builds-have-their-own-passkey-domain-review-0-1-follow-up)). |
| **The app code you run** (the web wallet as served) | everything it renders and every request it asks the authenticator to sign | — (this is the Bybit class: [§5](#5-adversaries-and-outcomes), [§6.7](#67-the-signing-page), [§12](#12-build-and-release-verifiability)) |
| **SignThis's Chrome extension**, if the person installs it (`services/signthis/build-extension.ts`) | it holds `https://getvela.app/*` once the person allows it (so it can use `getvela.app` passkeys); no host permission at install, no background or content script | the bytes of its page: the wallet accepts it only at a pinned `H` (`signthis::pins::EXTENSION_VERSIONS`) |
| **RPC nodes** | liveness; balances and history shown (one node's word) | a signing verdict: simulation, state diff, code and authority reads need two independent providers, or the person's own node ([§6.4](#64-two-provider-simulation-and-the-state-diff-guard)) |
| **Relay** (vela-relay, `service_defaults::BUNDLER_SERVICE_URL`) | inclusion and timing within the operation's validity window; quoting the gas price | the operation's content, the fee amount and recipient (signed); `settlementGas` above the cap ([§6.11](#611-the-settlementgas-cap)); a per-gas price above 3× the wallet's own reading; keeping the recoverability rule (its Ethereum record guard is defence in depth, [§6.16](#616-the-activation-gate)); whether the wallet is saved to Ethereum (its receipt is never proof: the wallet reads its deploying operation's events and code through its own RPC, [§6.16](#616-the-activation-gate)) |
| **Chainlink price feeds on Ethereum mainnet** (`price_feeds::FEEDS`), read through the RPC pool | the fiat figure shown, and the token amount a fiat-denominated entry becomes | a stale, zero or negative answer: it is "price unavailable", never a number (spec 111 B5). A wrong but fresh answer changes how much a fiat amount sends; the token amount is shown before signing |
| **Passkey model directory** (`service_defaults::AAGUID_DIRECTORY_URL`) | naming an authenticator model | — (display only) |
| **Analytics host** `tj.appsdata.org` (Rybbit) | — | the web wallet contacts it never: it collects no usage statistics (spec 111 D10); the website getvela.app loads Rybbit's script, unpinned and with no `script-src` CSP, on every page except `/chain-setup` (`app-web/getvela.app/src/routes/+layout.svelte`; G27). [§11](#11-privacy) |

---

## 5. Adversaries and outcomes

| Adversary | Can | Cannot | What stops it | What does not |
| --- | --- | --- | --- | --- |
| **Malicious dApp** (connected) | ask for any transaction, batch or signature; show a misleading page | sign without the person; take the account over through a self-call, a delegatecall leg, a `SafeTx`, or the account's authority over a Safe it owns | clear signing; the self-call and parent-Safe guards ([§6.2](#62-the-self-call-and-parent-safe-guards)); the approval guard; two-provider simulation; WYSIWYS binding; SIWE binding | a transaction the person reads and approves that is harmful in substance (a legitimate-looking swap to a bad pool, an approval to a drainer the person accepts) |
| **Phishing website** (not on `getvela.app`) | imitate Vela | use `getvela.app` passkeys: browsers offer them only to `getvela.app` and its subdomains | WebAuthn's RP ID rule; the website's own pages deny themselves passkeys (`app-web/getvela.app/src/lib/security-headers.ts`); only `wallet.getvela.app` and `sign.getvela.app` keep them | a person who types a seed-like secret or approves something on a site that uses its own keys |
| **Compromised wallet frontend or CDN** (the served web wallet) | show anything; ask the `getvela.app` passkey for any signature, directly | — | for a page-only or custom-domain account, the page is the authority ([§6.7](#67-the-signing-page)); otherwise only build verification after the fact ([§12](#12-build-and-release-verifiability)) | **this is not stopped for `getvela.app` accounts.** The signing page gives display assurance, not authority (`signing_venue.rs`, "What this does NOT claim") |
| **Compromised Vela service** — relay | delay, refuse, reorder or time an operation inside its 30-minute window; set the per-gas price, up to 3× the wallet's own reading | change what was signed; bill gas above the cap; land an operation after `validUntil` | the signature; `user_op::SAFE_OP_LIFETIME_SECS`; `fee_policy::settlement_gas_cap` | censorship (switch relays or run your own; there is no self-submit button); a swap landed at the worst moment within its slippage and window |
| **Malicious RPC** (one provider) | lie about balances, history, simulation, code, owners, prices; at sign-in, about a Safe's owners and keys; about whether the wallet is active on Ethereum | give a plain (non-"anyway") verdict alone; make a new device save a founding set that does not make the address entered; make any network deploy the wallet from keys that do not make its address; let a send through the activation gate on an error, an unanswered read, or its own claim of code alone | two independent providers per verdict read (`app::corroborate`); chain-id probe; `safe_config::record_step` and the assertion check ([§6.12](#612-sign-in-verification)); `user_op::init_code_for_account`; `activation::activation_from_answers`, two providers for "active" ([§6.16](#616-the-activation-gate)) | balances, history and prices (one node's word); refusing sign-in or reporting "not active" (an honest refusal, retried); two colluding providers, or one backend behind two brands (provider independence is a domain heuristic) |
| **Malware or a rogue native app** on the device | ask an authenticator for a `getvela.app` signature over CTAP (a native client writes its own `clientDataJSON` origin); a browser extension with `getvela.app` permission can use the passkeys | — | nothing in Vela (it ships no native client since spec 111, and none of its code speaks CTAP). App associations limit which apps the OS lets use platform passkeys, and Vela lists none; they do not gate CTAP | **not in scope to stop**: software you run is trusted (SECURITY.md "Out of scope") |
| **Device theft** | hold the device | sign without user verification | the authenticator's user verification on every signature | a thief who passes it (knows the PIN): then move funds ([§8](#8-keys-and-accounts)) |
| **Passkey-sync account takeover** (Apple / Google account) | obtain the synced passkey | — | — | **nothing in Vela stops this.** A synced key is as strong as the account behind it; a security key does not sync |
| **Domain, registrar or DNS takeover** | serve pages and association files that use every `getvela.app` passkey | — | — | **not stopped.** Domain controls (registry lock, DNSSEC, CAA, HSTS preload) are not documented here ([§13](#13-known-gaps-and-accepted-risks)) |
| **Supply chain** (dependencies, vendored code, CI, the committed wasm) | ship code into a build | change the committed web core without CI noticing | cargo-deny, JS audits, Dependabot, the byte-for-byte web-core rebuild ([§12](#12-build-and-release-verifiability)) | a malicious dependency that passes audit; desktop builds are attested, not reproducible |
| **AI agent / prompt injection** (moot in the wallet since spec 111 D17: it has no agent channel) | an agent following the whitepaper's A.13 builds an operation and hands the person a SignThis link | sign, or change what SignThis shows | SignThis shows the request itself and the person's passkey signs only there ([§6.7](#67-where-a-signature-is-confirmed-signthis)) | a person who confirms what they did not mean to |

---

## 6. Defences: guarantees and non-guarantees

Each defence names the rule (the core owns it; every shell renders it), what it guarantees,
what it does not, and the tests or vectors that pin it. Vectors under `tests/vectors/` are
replayed by the core and by every shell through the real core.

### 6.1 Clear signing and provenance

- **Rule.** `rust/crates/vela-core/src/app/clear_signing.rs`: calls and EIP-712 messages are
  decoded with the ERC-7730 descriptors compiled into the build (`BuiltIn`; none is fetched since
  spec 111) or a token-standard shape (`Standard`), then a public selector database as a last
  resort (`SelectorDb`). Each reading records where its bytes came from (`ClearProvenance`). Only
  `BuiltIn` is "verified" (`ClearProvenance::is_verified`), and every other reading is floored at Normal risk by
  `project_result`, so only the app's own words can grade a call green
  ([hardening §14](security/hardening.md#14-only-the-apps-own-words-grade-a-call-green-review-1-4)).
  Typed-data requests are read as exactly one document; a request with more than one is refused
  (`rust/crates/vela-core/src/typed_data_request.rs`, the VELA-2026-001 fix).
- **Guarantees.** The sheet shows Vela's own decoding of the bytes that will be signed, with the
  provenance said. No service supplies descriptors, so none can make a call "verified" or green. A
  reading whose only source is the selector database (4byte) lifts nothing
  out of "… anyway" (§41, P2-6, `sign_confirm::posture`): a transaction it describes is a plain
  press only when its simulation is corroborated, and a signature it describes is "… anyway".
- **Does not guarantee.** That a SelectorDb description is true: anyone can register a selector
  name. That a contract without a built-in descriptor is described at all. That an EIP-712
  message is harmless: typed data can authorise asset movement (Permit, Permit2, orders), and
  the guards in §6.2–§6.3 apply to it. Recipient facts ("is it a contract", "first time") and the
  `no_code` probe are one node's word; they only add cautions.
- **Tests.** `tests/app_clear_signing.rs`; `tests/typed_data_wysiwys.rs`; `r22_signing_truth.rs`.

### 6.2 The self-call and parent-Safe guards

- **Rule.** `self_call_guard::detect_self_call` refuses, with no override, a dApp request for a
  call from the account to itself (owner, threshold, module, guard, module-guard,
  fallback-handler, `setup`, `execTransaction`, `execTransactionFromModule`), any `delegatecall`
  leg, and a `SafeTx` typed-data signature, recursing through `multiSend` and `execTransaction`
  to depth 4 (`SelfCallFunction`). Empty-calldata self-calls are allowed (the fee leg and the
  estimator use them). `parent_safe_guard::verdict` extends this to **every Safe the account
  owns**: `execTransaction`, `approveHash` (`parent_safe_guard::APPROVE_HASH`), the admin list,
  `SafeTx` / `SafeMessage` typed data under that Safe's domain, and — §41, because a Safe v1.5.0
  checks an owner contract with `isValidSignature(bytes32)`, the very form a site's wrapped
  signature answers — `SafeOp` typed data for that Safe (its `safe`, under the 4337 module's domain
  or any other), whatever the Safe's version (`SelfCallFunction::SafeOpTypedData`). Every address
  is taken in one form: at arrival a transaction's `to`, every `wallet_sendCalls` leg's `to` and a
  typed-data `verifyingContract` that is not `0x` and exactly 40 hex digits is refused -32602
  (`tx_request::is_canonical_address`, `TxRequestError::BadAddress`); and the guards themselves
  read an address the way the encoders do — bare, `0X`, or under-width and left-padded
  (`self_call_guard::normalise_address`). "Owns" is an `isOwner(account)` read (`SignOperation::ReadSafeOwner`) that must be corroborated
  by two providers; `true`, an unreadable answer or a disagreement refuses. The submit step
  checks the final params again (`parent_safe_guard::enforce`).
- **Guarantees.** A connected site cannot obtain a signature that changes who controls the
  account or a Safe it owns, through any of these shapes, however the target address is written
  (a non-canonical spelling is refused at arrival; G24, closed by §41), on any shell or the
  signing page.
- **Does not guarantee.**
  Protection against a shape outside the list (a future Safe version's
  new admin function, a module's own admin calls on a Safe that has one). An `isOwner` read for a
  Safe on another chain is made on the request's chain only. The signing page cannot read the
  chain, so it refuses these shapes on **any** Safe but the account, which is stricter.
- **Tests.** Vector `tests/vectors/rules/parent-safe-guard.json` (59 cases, `at_arrival` among
  them); `tests/app_self_call_guard.rs`, `tests/app_parent_safe_guard.rs`.

### 6.3 The approval guard

- **Rule.** `rust/crates/vela-core/src/app/approval_guard.rs` detects approval-granting shapes
  from raw calldata and typed data (approve, increaseAllowance, `setApprovalForAll`, ERC-2612
  and Permit2 permits, Permit2 witness transfers), including approvals carried inside
  `multicall`, Multicall3 and `multiSend` up to four carriers deep
  (`approval_guard::calldata_approvals`). An amount of 2^128 or more is "unlimited"
  (`approval_guard::UNLIMITED_CAP_256`); one of at least 100× a read, non-zero balance is said in
  the danger tone (`approval_guard::FAR_ABOVE_BALANCE_TIMES`). An unbounded amount is kept as the
  dApp asked unless the person caps it, and the submit guard lets it through only with consent
  for that one approval, in that one leg (`SignApproveOpts.unlimited_approved_legs`).
- **Guarantees.** No unbounded approval is signed without the sheet having shown it as such, and
  consent for one does not cover another. A whole-collection grant (`setApprovalForAll(true)`) is
  a held danger alone as in a batch, and a carrier past the guard's limits (deeper than four,
  more than 64 calls, an encoding that does not hold together) is "… anyway", never "no approval"
  (`GuardView::carrier_unread`; §41, P2-4). A grant an unread carrier makes is caught by its own
  log in the simulation (§6.4).
- **Does not guarantee.** That a bounded approval is safe. Signed permits cannot be capped (they
  are signed as asked or refused). Batch legs are judged by the 2^128 line only (no per-leg
  balance). There is no allowance list or revoke screen (KNOWN-BUGS R22-PLAN-1). The signing page
  reads `PermitBatch`, `PermitBatchTransferFrom` and `PermitBatchWitnessTransferFrom` as generic
  typed data.
- **Tests.** `tests/app_approval_guard.rs`, `tests/app_sign_request.rs` (per-leg waiver),
  `tests/app_batch_id_097.rs`.

### 6.4 Two-provider simulation and the state-diff guard

- **Rule.** A read a verdict stands on is a corroborated read: the RPC pool asks a second
  endpoint from another provider (`app::corroborate::provider_of`, `corroborate::independent`; one
  endpoint per other provider, best-scored first, within `rpc_pool::WITNESS_BUDGET_MS`; never
  hedged), after each endpoint has reported the chain's id. The core compares meaning, not bytes: simulation within 2 %
  (`sim_outcome::SIM_AGREE_BPS`, showing the worse figure), the state diff by its verdict, code,
  storage and `eth_call` exactly (`corroborate::same_answer`). This covers the sign sheet's
  `eth_simulateV1` and the parent-Safe `isOwner` read. With "Only use my node", the
  person's node is trusted alone, and the sheet says so (`corroborate::own_node`). Where the pool
  holds no other provider at all (`corroborate::SOLE_PROVIDER_KEY`), a simulation is "… anyway";
  a site's guard (`isOwner`) stays strict. The **state-diff guard** (`debug_traceCall` prestate
  diff) applied only to multisig reviews and went with multisig (spec 111).
- **Guarantees.** One lying or compromised node cannot produce a plain verdict: alone it gives
  "unconfirmed" ("… anyway"); beside an honest node it gives "disagreed". The verdict counts NFTs
  (ERC-721, ERC-1155) and the approvals the account grants (ERC-20 / ERC-721 `Approval`,
  `ApprovalForAll`, Permit2) as changes, inside the two-node agreement; a log of those events
  naming the account that Vela cannot read is "This changes something Vela can't read" and
  "… anyway", never "No asset changes"; an unbounded grant the simulation finds is a held danger
  whatever carried it (`sim_outcome::derive_deltas`, `grants_unlimited`, `changes_unread`; §41,
  P2-3). "Only use my node" trusts a node the person chose, never a URL built from a retired
  provider key (`network_admin::has_own_rpc`; §41, P2-8). A lie can make Vela
  refuse; it cannot make a verdict plain.
- **Does not guarantee.** Independence beyond a registrable-domain heuristic (two brands reselling
  one backend count as two). Two colluding providers. On a network Vela's curated lists cover with
  one provider, the other source comes from the public RPCs built into the core
  (`rust/crates/vela-core/src/app/chain_rpcs.rs`; no service names it since spec 111, G26). A state
  diff for a Vela account's transactions: there is none; those rest on simulation and the guards.
  Ordinary display reads (balances, history, prices) are one node's word.
- **Tests.** Vector `tests/vectors/rules/signing-truth.json` (simulation envelopes, `isOwner`
  readings, provider URLs); `tests/r22_signing_truth.rs`. (The fork test of a real drain behind a
  lying proxy went with multisig in spec 111; nothing replays this against a forked chain now.)

### 6.5 The review door

Removed with multisig (spec 111): it kept an unread multisig review from being signed. A Vela
account's own signing is gated by §6.6.

### 6.6 Hold-to-confirm

- **Rule.** `sign_confirm::posture` makes the confirm "… anyway" whenever anything Vela checks
  could not be read ([§7](#7-fail-open-and--anyway-inventory)). Every "… anyway" and every danger
  is held for `sign_confirm::HOLD_TO_CONFIRM_MS` (1.5 s); with assistive technology, a first
  activation arms and a second within `sign_confirm::CONFIRM_AGAIN_WINDOW_MS` (5 s) confirms. A
  "… anyway" is always the person's to make: the "Refuse blind signing" setting that refused
  every one was removed with Settings' Security section (spec 111 B18, 2026-12-07); a device
  that stored it drops the key on start (`storage_catalog::RETIRED_KEYS`). Every unbounded grant, however
  nested (a carrier, a batch leg, a permit, Permit2's witness transfer), is a held danger
  (`sign_confirm::guarded_posture`, §39). A re-check of a verdict already on the sheet keeps its
  door, so a hold or an arm is not cut by it.
- **Guarantees.** No unread check is confirmed by a tap, a double tap or a press made while the
  sheet is arriving. The signing machines
  hold the gate themselves (§41, P2-5): `sign_request` works the posture out again at approve
  time from the views the sheet showed (`SignApproveOpts::review`) and takes an "… anyway" only on
  the person's explicit "… anyway" press (`anyway_confirmed`), and nothing with no review. A transaction whose reading never
  started cannot be confirmed (`sign_confirm::is_transaction`, §41, P2-7).
- **Does not guarantee.** That a person reads a held warning. The hold's duration: the core
  cannot observe a press, only what the shell reports of it (`anyway_confirmed`); a shell that
  lies about its own views is outside this model.
 The default is off on purpose
  ([hardening §13](security/hardening.md#13-every-check-vela-could-not-read-is--anyway-review-1-3)):
  networks with one provider or no `eth_simulateV1` would otherwise refuse ordinary transactions.
  The signing page draws "… anyway" as the app's word and has no hold of its own. Hold and the
  assistive path have not been walked by a person on real hardware.
- **Tests.** `tests/r22_signing_truth.rs` (posture for every simulation kind, refuse-blind).

### 6.7 Where a signature is confirmed: SignThis

Spec 111 B18 (owner, 2026-12-07). The trusted signing page (`sign.getvela.app`) is retired;
signatures are confirmed in **SignThis**, an independent single-page signer whose bytes are
checked before every signature (`rust/crates/vela-core/src/signthis.rs`).

- **The web wallet confirms only in SignThis.** Its code is served fresh on every load, so a
  compromised server, CDN or deploy could show one thing and sign another; there is no in-wallet
  confirm on the web (`signing_venue::signing_route`). A development host (the wallet served where
  its own passkeys are not `getvela.app`'s) signs its own passkeys in the wallet, as before.
- **No shell confirms on its own** (spec 111 D15): Vela's Chrome extension, which could confirm in
  its own screen, is retired. A stored `SigningVenue::InVela` (the record's default, or that
  extension's choice) reads as SignThis; it can no longer be chosen (`signing_venue::venue_allowed`).
  SignThis's own Chrome extension is a SignThis channel like its web page: chosen per
  `getvela.app` account, checked by its page's hash, its answers accepted only from its origin.
- **Every SignThis endpoint is verified the same way, the person's own too**
  (`rust/crates/vela-core/src/signthis/endpoints.rs`). SignThis is one build: every deployment
  of a release serves the same sign.html. Before opening an endpoint the shell fetches
  `<origin>/b/<H>/sign.html` for the release versions pinned in the core
  (`rust/crates/vela-core/src/signthis/pins.rs`), hashes the body, and the core opens only bytes
  that are the release their address names (`endpoints::admit`). An answer is accepted only from
  that endpoint's origin, at a pinned version, for the request's rpId (`signthis::answer`, rule
  3). A modified deployment is refused with the reason and never opened.
- **An endpoint signs only for an rpId its host is under** (SignThis DEPLOY.md §2;
  `endpoints::compatible`). An account uses the default endpoint when it is compatible, else the
  first compatible one; with none, a signature is refused with the way forward (add a SignThis
  deployment on the account's domain) — `VenueBlock::NoSignThis`.
- **Does not guarantee.** The check and the open are two requests to the same host: a host that
  serves the checked bytes to the check and others to the window is not caught (SignThis
  DEPLOY.md §3; the SignThis extension is not exposed to this). A browser extension the person
  granted access to the SignThis host can change the page. On the web the wallet's own code runs
  the check, so a fully compromised wallet can open a page of its choosing; it still cannot make
  the core accept an answer from another origin or version.
- **The wallet never calls Elume** (spec 111 D11). Explaining a request is SignThis's business;
  SignThis may link out to Elume itself. No request, credential or explanation passes between the
  wallet and Elume, so nothing Elume says can reach the wallet's sheet or its risk reading. An
  older build's stored Elume credential is deleted on start (`storage_catalog::RETIRED_KEYS`).
- **Tests.** `tests/signthis_answer.rs` (`an_answer_is_held_to_the_endpoint_the_request_was_handed_to`),
  the `endpoints` and `signing_venue` unit tests; web `signing-route.test.ts`,
  `signthis-handoff.test.ts`; e2e `app-web/vela-wallet/e2e/signthis-endpoints.e2e.ts`.

### 6.8 Integrity pinning (build trust roots)

What a build pins rather than fetches: the SignThis release versions (`signthis::pins`, §6.7); built-in descriptors (§6.1); the contract addresses that make an account's address
(`rust/crates/vela-core/src/safe.rs`, frozen by the identity vector in `tests/vectors/safe.json`);
the production service defaults (`rust/crates/vela-core/src/service_defaults.rs`); the built-in
networks and their public RPCs (`network_admin::BUILTIN_CHAINS`, `rust/crates/vela-core/src/app/chain_rpcs.rs`),
the stablecoin table (`rust/crates/vela-core/src/app/token_registry.rs`) and the Chainlink feed
addresses (`price_feeds::FEEDS`), none of which is fetched since spec 111; the app associations (§4). Pinned by tests, not by a signature: whoever can change the source and ship a
build can change any of them.

### 6.9 Fee binding and the press freeze

- **Rule.** The fee is in band: a transfer to the relay inside the MultiSend the passkey signs,
  with zero EntryPoint fees and no paymaster (`docs/ARCHITECTURE.md` "Fee model"). The amount is
  `max(settlementGas × inBandFeePerGas[tier] × 1.125, floor)` where the relay bills gas used
  (the 12.5 % is `fee_policy::FEE_HEADROOM_BPS`, below), and
  `3 × gas limits × max(wallet reading, relay price)` only against a relay that publishes neither
  figure (`fee_policy::IN_BAND_PRICE`, the `Charge` variants). A wallet send is bound review →
  hash (`signed_review::reviewed_safe_op_hash`); a dApp's request is bound to the review frozen at
  the confirm (`signed_review::DappReview`, `signed_review::dapp_safe_op_hash`,
  `signed_review::dapp_message_hash`). From the press to its signature the figures pressed are
  frozen; a quote that moved under the press signs nothing and says so (`send::press_frozen`). Fees round up at the shown places (`fee_policy::fee_figure`);
  Max sends exactly what it shows (`send::max_shown_exact`). **§39:** a quote at or under the
  figure on screen signs exactly the figure on screen (charged = shown, the relay gets at least
  its quote); only a rise stops, said why (`send::quote_within`, a site's
  request through `SignApproveOpts::current_fee` and `sign_request::fee_rose`). A fee at the
  relay's published price carries `fee_policy::FEE_HEADROOM_BPS` (12.5 %, one block's base-fee
  rise). A site's sheet carries the fee drawn when the confirm began and holds it still while
  armed or held.
- **Guarantees.** The amount, recipient and fee signed are the ones shown; nothing is signed on a
  figure nobody saw, and nothing above it. A shell cannot hash an operation whose calls differ
  from the reviewed ones. A quote that moves down never stops a press.
- **Does not guarantee.** That the fee is close to the on-chain cost: the README records one swap
  charged about 14× its gas; the headroom is paid, not refunded (G23).
- **Tests.** Vector `tests/vectors/rules/send-fee-cover.json`; `tests/app_send_fee_cover.rs`
  (`the_figures_signed_are_the_figures_pressed_or_nothing_is_signed`,
  `a_max_that_moves_and_moves_back_is_said_each_time`); `tests/app_sign_request.rs`
  (`a_site_send_signs_the_fee_shown_or_nothing_when_the_quote_rose`); `r22_signing_truth.rs`
  (`attest`); a test per shell that a drifted operation prompts no passkey.

### 6.10 validUntil: every SafeOp expires

- **Rule.** `validAfter = 0`, `validUntil = now + 30 min` (`user_op::SAFE_OP_LIFETIME_SECS`,
  `user_op::validity_window`, `user_op::stamp_validity`). `user_op::signable_safe_op_hash` refuses
  an operation with `validUntil = 0`, so a path that forgot to stamp signs nothing. The EntryPoint
  enforces the window (AA22), read as "expired, nothing was sent" (`user_op::is_expired_rejection`).
- **Guarantees.** A relay cannot land a signed operation more than 30 minutes after it was signed.
- **Does not guarantee.** Anything inside the window: a relay can still choose when within it. A
  device clock more than 30 minutes behind the chain expires every operation (said honestly, not
  diagnosed).
- **Tests.** The unit tests of `rust/crates/vela-core/src/user_op.rs` (the window stamped, an
  unstamped operation refused, AA22 read as expired). The fork test that checked the module's
  `getOperationHash` against the core's on a forked chain was removed in spec 111; the hash's
  agreement with the deployed module is no longer re-proven on chain.

### 6.11 The settlementGas cap

- **Rule.** `fee_policy::settlement_gas_cap`: a published bill is refused
  (`FeeFailure::SettlementGasTooHigh`) above the lower of the signed gas limits and 125 % of the
  wallet's own gas model + 50,000 (`fee_policy::SETTLEMENT_GAS_FACTOR_PERCENT`,
  `fee_policy::SETTLEMENT_GAS_MARGIN`, `fee_policy::static_limits_for`).
- **Guarantees.** A relay cannot bill gas the operation can never use, nor inflate its bill with
  its limits where the wallet has its own model.
- **Does not guarantee.** A bound on a contract call the wallet could not measure (only the
  signed limits bound it), nor on a relay older than CONTRACT v2 (`Charge::Marked`, priced on the
  relay's limits).
- **Tests.** Vector `tests/vectors/rules/settlement-gas-cap.json` (16 cases).

### 6.12 Sign-in verification

- **Rule.** A passkey this device already holds an account for enters at once, with no chain read.
  A passkey used at Sign in that no account here knows is first looked up by its key alone in the
  Gnosis registry contract, read only (spec 111 D6, `registry_chain::legacy_by_key_step`), as a
  wallet created before spec 111 was always found: a unit counts only if a member is a key the
  assertion recovers and its members derive the address its metadata names — the address is then
  that derivation, never the metadata's claim, and it is read on Ethereum like any address below
  (an active Safe's key set decides; with none, the recorded wallet is saved). A key that founded
  several such wallets lists them (each one's recorded name and derived address) and the person
  picks one; none goes on to the address. The registry unanswered is "can't read the chain", with
  Try again or "Enter the address instead", never a silent fall to the address question.
  Otherwise the person enters the wallet's address (spec 111, D5/B13), and the core
  reads Ethereum (`rust/crates/vela-core/src/app/login.rs`, `rust/crates/vela-core/src/safe_config.rs`):
  if the address holds a Safe, `safe_config::record_step` reads its record: the current set is
  `getOwners()` + `getThreshold()`, each owner resolved to its passkey through the signer's
  configuration, and the founding set must derive the address entered (otherwise
  `KeySetRefusal::NotASafe`, `NotVelaSetup` or `FoundingMismatch`); an owner of another kind is
  `OwnerKind::Other`, counted and never signed with. The one assertion asked must verify under a
  current key (spec 112 K13), so a removed key does not sign in. If the address
  holds no code, the keys the assertion recovers (`webauthn::recover_candidates`) are tried: a
  one-key wallet not yet activated is one whose own address is the address entered; a wallet
  created before spec 111 is found in the Gnosis registry contract, read only, and counts only if
  its members derive the address (`registry_chain::legacy_step`; not asked again when the registry
  already answered "none" by key for the same signature). Neither: the person may use each
  of the wallet's passkeys in turn (spec 111 B14); after each, the core searches every subset of
  the passkeys used × one recovered candidate each × key 0 for the set that derives the address
  (`safe_config::recover_founding_keys`, at most 7 passkeys), and saves the wallet only on a match;
  stopping, or 7 with no match, is refused ("the passkeys you used don't make this address"). Accounts saved before spec 111 that only the old key
  index vouched for stay unconfirmed and show no receive address (`app::receive_standing`) until
  `registry_resolve::confirm_step`, reading the chain alone, confirms or refutes them.
- **Guarantees.** Nothing read is believed unchecked: a lying node or a forged registry entry
  cannot make a new device save a key set that does not make the address entered (a collision with
  the address is infeasible), and a passkey that is not one of the wallet's keys is refused.
- **Does not guarantee.** Availability: with no Ethereum (or Gnosis) node answering, sign-in on a
  new device waits ("can't read the chain", retry). A multi-key wallet not yet saved to Ethereum
  can be added on another device only with every one of its passkeys (B14). The registry's names
  in the wallet picker are the owner's metadata, unverified (only the addresses are derived). The
  wallet's name comes from the asserting passkey's
  `user.id`; other keys are named generically.
- **Tests.** `tests/app_login.rs`; `tests/activation_vectors.rs` with
  `tests/vectors/activation.json`.

### 6.13 ERC-6492 and SIWE

- **Rule.** A message signature from an account with no code on the request's chain (or whose code
  could not be read) is wrapped in ERC-6492's envelope with the account's own factory call
  (`user_op::message_signature`, `user_op::erc6492_wrap`, which refuses keys that do not make the
  account). An EIP-4361 sign-in is refused, never "anyway", unless its domain is the requesting
  origin's host (and port when named), its URI is on that host and its chain id is the request's
  chain (`clear_signing::sign_in_refusal`).
- **Guarantees.** Counterfactual accounts' signatures verify with 6492-aware verifiers; a sign-in
  for another site or another chain is never signed.
- **Does not guarantee.** Verification by a plain EIP-1271 caller that does not know ERC-6492,
  for an undeployed account.
- **Tests.** `tests/erc6492.rs`; `tests/app_sign_request.rs`. (The fork test and the viem
  universal-validation script were removed in spec 111; the envelope is pinned by vectors, not
  re-verified on a forked chain.)

### 6.14 The mailbox rules

Removed with multisig (spec 111): the multisig proposal mailbox is gone.

### 6.15 The production-write guard (development builds only)

- **Rule.** In a test build (dev-fixtures, a debug build, the web's dev server), a write to a production host is refused
  before it leaves the device (`service_defaults::write_verdict`; reads in
  `service_defaults::READ_RPC_METHODS` are allowed). Only `VELA_ALLOW_PRODUCTION_WRITES=1` lets a
  test build write. Release builds never install the guard.
- **Guarantees.** Protects production services from test builds. **It protects users from
  nothing**, and is listed here only because it is a security-process control
  ([incidents.md](security/incidents.md)).
- **Tests.** Vector `rust/crates/vela-core/tests/vectors/rules/production-writes.json`;
  `tests/production_writes.rs`; each shell's guard tests.

### 6.16 The activation gate

- **Rule.** A wallet is activated (in the copy, "saved to Ethereum") by its first UserOperation on
  Ethereum (chain 1), its fee paid from its own balance there in ETH or a supported stablecoin
  (USDC, USDT, DAI or PYUSD; the fee machine picks a coin that covers it) and sent through the relay
  as an ordinary bundler; nothing is sponsored (spec 111, D4). The home's "Save to Ethereum"
  button appears once some coin's balance covers the activation's live quote
  (`activation::activate_card`); the fee itself is shown at the send's confirm. Whether it is active is never one node's word. Each question reads
  `eth_getCode(address, "latest")` on chain 1 through the RPC pool's corroborated call — two
  endpoints of two independent providers, each asked its chain id first, or, with "Only use my
  node", the person's node alone, said as such (`rpc-pool.ts` `poolCorroboratedCall`). The web hands
  each answer over as the node gave it, with the endpoint's host
  (`app-web/vela-wallet/src/lib/services/activation.ts`: the result verbatim, a JSON-RPC error as an
  error, nothing as unreachable), and the core judges them through the wasm
  (`activation::activation_from_answers_json`, export `activationFromAnswers`): providers are told
  apart by registrable domain (`corroborate::provider_of`), so the same host — or the same provider
  under two names — counts once. Code from two providers is active. Code from one with no second
  answer (unreachable, an error, garbage, the same provider again) is unknown: the gate refuses, the
  person retries, nothing is cached. Code from one provider against no code from another is unknown
  and logged (`basis: "disagreed"`), never a pick. No code from any provider is not active — one
  answer is enough, because "not active" is never cached and only refuses. No answer at all is
  unknown, never active and never "not active". Two exceptions need no second node. The first is
  the wallet's own deploying operation on chain 1, read through the wallet's own RPC pool — the
  same bar whitepaper A.13.9 sets for an agent: the EntryPoint's `UserOperationEvent` for the
  userOpHash the wallet submitted, with `success` = 1, and its `AccountDeployed` for that hash and
  the wallet, in one transaction and not removed by a reorg (that transaction's
  `eth_getTransactionReceipt`, asked of the pool), and `eth_getCode` at the wallet, asked of the
  pool, hashing to the SafeProxy's runtime code (`activation::deployment_proves_active`,
  `SAFE_PROXY_RUNTIME_KECCAK`; basis `own_deployment`). The events without that code are unknown,
  never active and never "not active". **The relay's receipt is never proof**: it is the relay's
  word, and the core does not take it as an input. All it may do is name the transaction to read
  (`services/activation-receipts.ts` keeps, from `requestUserOpReceipt`, the one receipt
  chokepoint, the hash the wallet submitted and the transaction hash the relay named for it); a
  relay that names a transaction that does not exist, or that holds another operation, names
  nothing the core accepts. While that operation is on its way — the wallet submitted it (the
  tracker's hand-off of an operation the relay took, `tracker-resident.ts`) less than ten minutes
  ago by its own clock, and the pool shows no transaction for it — the reading is unknown
  (`basis: "deployment_pending"`), never not active: the pool lagging behind a Save that landed
  does not bring Save to Ethereum back, so the person is not asked to pay for it twice. The gate
  keeps refusing other networks (unknown refuses), and says why: the Save is still confirming
  (`GateRefusal::DeploymentPending`, 4100 to a dApp), not "Ethereum didn't answer". The window runs from the wallet's own submit
  and no receipt moves it (`activation::deployment_pending`, `DEPLOYMENT_PENDING_MS`); a mined
  transaction proves the deploy or ends it at once (failed, reverted, another operation). So a
  relay that lies — accepts and never sends, or names a transaction that does not exist — holds
  the button back ten minutes at most and never makes the wallet active; past that, not active
  carries `deployment_lapsed` and the card says the last save was not confirmed. The second is the person's own node alone, by their choice, which
  stands as it does for every corroborated read (§6.4). The single-answer door
  (`activation_from_answer`, export `activationFromAnswer`) still judges one answer, and is no
  longer what the web reads activation through. Only active is cached on the account record, for
  good (`activation::effective_activation`). Every path that submits a
  UserOperation — Send, the activation itself, a dApp's transaction on any transport, the agent —
  asks the gate first (`activation::submit_gate`): on Ethereum everything is allowed; on another
  network a wallet not known to be active is refused with the reason and the way forward, and a
  dApp gets EIP-1193 error 4100 (`activation::GATE_DAPP_CODE`). Message signatures are not gated.
- **The rule, and the relay's guard (spec 111 D16).** The whitepaper defines a wallet as
  _recoverable_ only once it has sent a transaction on Ethereum mainnet (5.7), and Appendix A makes
  the gate's consequence a rule for every client: no UserOperation carrying `initCode` on a chain
  other than 1 while the sender has no code on Ethereum (A.6). Vela's relay checks the same rule
  again before it admits such an operation: it reads `eth_getCode(sender)` on chain 1 through its
  own Ethereum RPC (never the wallet's `x-vela-rpc-url`) and refuses with `-32040` when there is no
  code, `-32041` when Ethereum cannot be read — never admitting on a guess
  (`ethereum_record::needs_ethereum_record`, `admission::require_ethereum_record`;
  VELA-RELAY-API-001 §5.4). **The relay is a guard, not a trust premise.** Nothing here depends on
  it: the wallet's gate above is the rule's keeper, and another relay — or anyone calling
  `EntryPoint.handleOps` directly — will not refuse. What the guard adds is that Vela's relays
  cannot be the means of deploying a wallet off Ethereum first, for this client or any other; what
  it cannot add is protection from a client that bypasses Vela's relays. Its own read is one
  provider's word: a lagging node that says "no code" refuses an operation the wallet was right to
  send (it is retried after the record is visible; nothing is lost), and a node that lies "code"
  lets through only what the client's own gate already refused to build.
- **What guards the keys (not this gate).** The activation answer is a gate, not a key source:
  nothing is built from it. An undeployed Safe's `initCode`, on every network, is built from the
  account's founding set — minted on this device, or read from Ethereum and checked at sign-in
  (`safe_config::record_step`, §6.12) — through `user_op::init_code_for_account`, which
  refuses keys that do not derive the account's address (`initCodeForAccount`, used by every
  initCode the web builds, `app-web/vela-wallet/src/lib/services/safe-transaction.ts`).
- **Guarantees.** No network deploys a wallet from keys that do not make its address. An error, a
  garbage answer or no answer never opens the gate, and never tells the person to activate a
  wallet that may already be active.
- **Does not guarantee.** A lying node that says "no code" refuses sends off Ethereum and shows the
  "Save this wallet to Ethereum" card (an honest refusal; activating an already active wallet is an
  ordinary zero-value send). One lying node that claims code at an undeployed wallet's address no longer opens the
  gate: it needs a second, independent provider to say the same. Two colluding providers, or one
  backend behind two brands (independence is a domain heuristic), can still open it and cache
  "active": a send on another network then deploys the wallet there from its own keys — the right
  Safe, but before Ethereum holds its configuration, so until its first send on Ethereum saves it
  there a new device can add a multi-key wallet only with every one of its passkeys (§6.12). The receipt exception rests on the bundler
  that returned the wallet's own receipt. With "Only use my node", the person's node is trusted
  alone. That a receive on another network before activation is spendable soon: it is, after
  activation on Ethereum.
- **Tests.** The relay's guard: `services/vela-relay/vela-relay-core/src/admission.rs` (the rule:
  no code, unreadable, code, and no read on chain 1 or without `initCode`) and
  `services/vela-relay/src/app/rpc/ethereum_record_tests.rs` (`eth_sendUserOperation` on the
  router against a local Ethereum JSON-RPC node: the named refusal, the retryable one for a node
  that is down, garbage or absent, and the read never going through the caller's header).
  `tests/activation_vectors.rs` with `tests/vectors/activation.json` (also replayed
  through the wasm by `app-web/vela-wallet/src/lib/services/activation.test.ts`, which drives
  `readActivation` over a stubbed corroborated pool: two providers' code is active; one answer,
  the same provider twice, a disagreement, errors, garbage and silence are unknown; no code is not
  active; the wallet's own deploying operation read back through the pool — its events and the
  SafeProxy's code — is active with no second provider asked, the events without the code are
  unknown, and a relay that lies about inclusion moves nothing; the wallet's own Save on its way
  with a lagging pool is unknown, not "not active", until the pool proves it or ten minutes pass,
  and a lying relay holds it no longer);
  `app-web/vela-wallet/src/lib/services/safe-transaction.test.ts` (a key set that derives another
  address is refused before any prompt).

---

## 7. Fail-open and "… anyway" inventory

Every place a person can sign something Vela could not fully check. Each is gated by "Refuse
blind signing" unless marked otherwise.

| Override | When it appears | What gates it | Why it exists |
| --- | --- | --- | --- |
| **Sign anyway: blind call or message** | a call or message no descriptor reads (`ClearSigningView`) | danger tone, 1.5 s hold | some legitimate contracts have no descriptor |
| **Sign anyway: unread batch leg** | one leg of `wallet_sendCalls` nobody reads (`ClearSigningView::sign_anyway`) | same | as above, per leg |
| **… anyway: simulation not read** | `eth_simulateV1` did not come back, timed out, is not offered, only one provider answered, or two disagreed (`sim_outcome::SimOutcome`) | caution or danger, held; "Check again"; the own-node hint | a single-provider pool or a network without `eth_simulateV1` would otherwise block ordinary use |
| **… anyway: simulation says it reverts** | the simulation reverts | danger, held | a simulation is one block's view on one or two nodes, not the execution; the decision (review 1-3) was "a revert blocks unless the person goes through … anyway" |
| **… anyway: a reading only 4byte gave** (§41, P2-6) | `ClearProvenance::SelectorDb` and no corroborated simulation (every signature such a reading describes) | held | anyone can register a selector name |
| **… anyway: something Vela can't read in the simulation** (§41, P2-3) | a log of an asset or approval event naming the account in a shape Vela does not read (`TrustDeltaKind::Unread`, `sim_outcome::changes_unread`) | held; "This changes something Vela can't read" | an unknown event shape must not read as "No asset changes" |
| **… anyway: a carrier past the guard's limits** (§41, P2-4) | a call nested deeper than four carriers, carrying more than 64 calls, or whose encoding does not hold together (`GuardView::carrier_unread`) | held | the guard bounds its own work; what it did not read is not "no approval" |
| **eth_sign** | `eth_sign` (signed as EIP-191 wrapped in the account's `SafeMessage`, `rust/crates/vela-core/src/sign_message.rs`) | blind, held; the signing page refuses `eth_sign` | dApp compatibility |
| **Unlimited approval kept** | an unbounded amount the person does not cap | red line, cap one chip away; consent per approval per leg. | Permit2 and EIP-5792 bundles revert if the approve leg is re-encoded |
| **Test-build production writes** | `VELA_ALLOW_PRODUCTION_WRITES=1` | test builds only; off by default | real-device passes that must write |

Where Vela fails **closed** with no override: the self-call and parent-Safe shapes (§6.2); a
sign-in that does not bind (§6.13); an operation with no expiry (§6.10); a fee or calldata that
drifted from the review (§6.9); an unknown page hash on the official host (§6.7); a key set read
from Ethereum whose founding set does not make the address, and a refuted account's receive address (§6.12); a
send on another network before the wallet is known to be active on Ethereum (§6.16).

---

## 8. Keys and accounts

- **The account.** A Safe v1.4.1 proxy with Safe4337Module v0.3.0 as module and fallback handler,
  owned by 1–7 passkey signers (`safe::MAX_MULTI_KEYS`), threshold m (1 ≤ m ≤ n, chosen at
  creation, default 1). Its address is CREATE2 over the setup data, which includes every founding
  key and m, so it is the same on every chain and exists before anything is deployed (`safe.rs`
  `compute_safe_address_multi`).
- **m-of-N, changeable keys (spec 112).** Keys can be added, removed or replaced and m changed, by
  the account itself signed by m of its current keys, only from the wallet's Keys screen (a dApp's
  self-call stays refused, §6.2). Ethereum first, then each other network is brought in step; an
  undeployed network is deployed from the founding set and updated in the same operation. An owner
  Vela can't sign with is counted, never signed with. Modules, guard, fallback handler and
  singleton are never changed.
- **Compromise means removing the key, on every network.** Until a network is updated, its old
  keys still control the account there — on a network where it is not deployed yet, the founding
  keys, a removed one included.
- **Recovery.** Enter the wallet's address and sign with any one current key (a synced passkey,
  a phone over hybrid, a security key). The wallet reads the key set from the Safe on Ethereum (or,
  for a wallet created before spec 111, from the Gnosis registry contract) and checks it against
  the address (§6.12). A one-key wallet not yet activated is found from the assertion alone. A
  multi-key wallet not yet activated can be added on another device only with every one of its
  passkeys (spec 111 B14) — until its first transaction on Ethereum mainnet, its address setup is
  stored only in the browser that made it, and the wallet says so wherever it shows the address
  (Receive offers Ethereum only; `activation::pre_activation`). There is no seed, no guardian and no social recovery: with fewer than m
  keys left, the account is lost.
- **No Vela service in sign-in.** There is no key index (spec 111): the only reads are Ethereum and,
  for older wallets, the Gnosis registry contract, through the RPC pool. With no node answering,
  sign-in on a new device waits and says why.
- **Domain loss.** The RP ID cannot move. Existing accounts can still sign through SignThis's Chrome
  extension (which can use `getvela.app` passkeys by permission, and makes no request to the
  domain), asked by a copy of the web wallet whose rpId is set to `getvela.app`
  (`app-web/vela-wallet/e2e/signthis-extension-domain.e2e.ts`), and through native software that
  reaches a phone or a security key over CTAP, which Vela no longer ships (the desktop app did until
  D9; the core's `ctap` module remains) (`app-web/getvela.app/src/content/docs/self-hosting.md`).
  A new owner of the domain could serve pages and association files that use every
  `getvela.app` passkey.
- **Not supported.** EIP-7702 delegation of a Vela account; migration to EntryPoint v0.8/v0.9 or
  Safe 1.5 for existing accounts (their address is fixed to the setup data).

---

## 9. The multisig model (removed)

Multisig (vaults with outside owners, proposals, the genesis service and mailbox, outside-owner
signing over PeerConnect / WalletPair) was removed in spec 111 (B1). A wallet's own 1–7 passkeys
are not multisig and stay (§8). The model as it was is in git history.

---

## 10. Network and RPC

- **The pool.** Each network is read through a pool of endpoints: the person's own, Vela's
  built-in default, the curated public fallbacks, and the public RPCs built into the core
  (`rust/crates/vela-core/src/app/rpc_pool.rs`, `RpcSource`; `rust/crates/vela-core/src/app/chain_rpcs.rs`).
  Nothing about a network is fetched (spec 111 B3). It
  scores, fails over, bans and self-heals. Endpoint URLs are filtered by
  `network_admin::is_allowed_endpoint_url`.
- **Verdict reads** need two independent providers (§6.4). Every source of a corroborated read
  must have reported the chain's id first; a node that names another chain is excluded from every
  read of that chain.
- **"Only use my node"** pins the pool to the person's node, trusted alone, and says so.
- **Adding a network** checks the twelve contracts an account needs and probes the P-256
  precompile with a real signature (`network_admin::P256_PRECOMPILE`).
- **What the relay learns.** The RPC URL the wallet uses for a chain, including any API key in it,
  is sent to the relay with each request so it can reach the same network.
- **dApp reads** are proxied to the node for an allow-listed method set
  (`rust/crates/vela-core/src/app/dapp_rpc.rs`); `eth_sendRawTransaction` is among them and is
  forwarded, not refused ([§13](#13-known-gaps-and-accepted-risks)).

---

## 11. Privacy

| Party | Sees | Retention | Opt-out |
| --- | --- | --- | --- |
| Ethereum (public, on chain) | once the wallet is activated: the address and each key's public key (the Safe's owners and passkey signer configurations); the wallet name is not written anywhere | permanent | none once activated |
| Gnosis registry contract (public, on chain) | wallets created before spec 111 only: each key's public key and credential id, the authenticator model, the wallet name and key labels, the address, the signed registration, as written then | permanent | none; nothing new is written |
| Relay | your address, the operations you submit, the RPC URL (with any key), your IP | operations kept for a limited time to retry and diagnose | run your own relay |
| RPC providers | every read, your IP | theirs | "Only use my node" |
| Passkey directory | a model id, your IP | theirs | — |
| Selector databases (sourcify, openchain, 4byte) | a function selector, as a last resort | theirs | — |
| GitHub issues | only what a person writes in an issue they open themselves; the wallet sends no reports (spec 111 D18) | public, under GitHub's terms | do not open one |
| Rybbit analytics (`tj.appsdata.org`) | the website only: page views and some clicks, on every page but `/chain-setup`. The web wallet sends it nothing: Vela collects no usage statistics (spec 111 D10) | Rybbit's | — (the wallet has nothing to turn off) |
| Apple / Google / your password manager | your synced passkeys; Apple's and Google's tunnel servers carry a hybrid (QR) ceremony | theirs | use a security key |
| Elume | nothing from the wallet: the wallet never calls it (spec 111 D11). SignThis may link out to it; following that link is the person's own visit | — | — |

The authoritative list for users is the privacy page
(`app-web/getvela.app/src/routes/privacy/+page.svelte`); the evidence behind it is
[`docs/privacy-evidence.md`](privacy-evidence.md). Requirement A03 is superseded where it
says servers keep only a public key and a name ([A03](requirements/A03-privacy-no-token-no-tracking.md)).

---

## 12. Build and release verifiability

How to check each artifact yourself is [`docs/security/verify.md`](security/verify.md), with a
one-page public summary at [`docs/security/review-pack.md`](security/review-pack.md#how-to-verify-vela-yourself).
In short:

**"Blocking" means: if branch protection requires it.** The CI jobs below run on every pull
request, and a red one fails the run. Whether a red job stops a merge is the repository's
branch-protection setting, which is an owner action that this repository cannot show or enforce
([hardening go-live](security/hardening.md#round-22-go-live-the-owner), item 2). Read every "blocks"
below with that condition.

- **Web core** (the wasm the web wallet runs): rebuilt in a pinned container by
  `rust/scripts/reproduce-web.sh` (`rust/scripts/web-build.Dockerfile`) and compared byte for byte
  with the committed module; CI job `web-core-reproducible` runs that on every PR. Measured
  byte-identical on two clean macOS builds; **Linux not yet measured** (G5): a CI run of this job is
  the first cross-host comparison, and if the container's bytes differ from the committed macOS
  build, the job fails.
- **Attestation of the web core.** The same job attests the module it built
  (`actions/attest-build-provenance`) **only on a push to `main`, and only when its rebuild matched
  the committed bytes** (the attest step runs after the compare). `main` is v0.9.8, which predates
  the job, so today no module served by wallet.getvela.app has an attestation and
  `gh attestation verify` on it fails. It can succeed only after this branch is merged to `main`
  and that run's container build matches (G5).
- **SignThis**: its source is `services/signthis`, but the wallet's build does not build it; the
  wallet opens only the release versions it pins, checked by hash before every signature (§6.7).
  `services/signthis/DEPLOY.md` documents its reproducible build, and CI
  (`.github/workflows/signthis.yml`) rebuilds every release in `services/signthis/releases.json`
  from its source commit and checks its hash.
- **The rest of the web wallet's JavaScript** is built by Vite on Cloudflare and is **not**
  compared byte for byte.
- **Release files** (SignThis's extension zip, built from the release's commit, and `SHA256SUMS`)
  carry GitHub build-provenance attestations from the `publish` job. The package is reproducible
  byte for byte (`services/signthis/DEPLOY.md` §1.4), and the release refuses one whose `H` the
  core does not pin. (Desktop packages went with D9, Vela's extension with D15.)
- **Supply chain**: `deny.toml` (cargo-deny over the Rust lockfile), JS audits, Dependabot
  (`.github/dependabot.yml`). (The vendored PeerConnect client and its rebuild check went with
  multisig.) Every third-party GitHub Action is pinned to a full commit SHA, its release named in a comment;
  Dependabot moves the SHA with the release, and `dtolnay/rust-toolchain` (pinned to its `stable`
  branch head, which has no release tags) is moved by hand. No CodeQL, secret scanning or SBOM
  (G18).
- **Tests that run where.** No fork test remains (the three went in spec 111). The web e2e suite
  runs nightly,
  except `e2e/signthis-extension-domain.e2e.ts` and `e2e/security-headers.e2e.ts`, which run in the
  `web` job on every PR.

---

## 13. Known gaps and accepted risks

Each item is open at the commit above. "Accepted" means decided and recorded; the others are work.

| # | Gap | Status | Where |
| --- | --- | --- | --- |
| G1 | **Provider independence is a registrable-domain heuristic.** Two brands on one backend count as two; it is no stronger than the pool's list. | accepted, documented | `corroborate::provider_of`; [hardening §12](security/hardening.md#12-one-rpc-never-decides-what-the-signer-believes-review-1-2-sec-parent-3) |
| G2 | **`getvela.app` accounts: the signing page is display assurance, not authority.** The page-scoped RP ID (keys only the page can use) is the fix. | owner decision, not built | `signing_venue.rs`; [hardening R22-3](security/hardening.md#owner-decision-a-page-scoped-rp-id-the-real-fix-not-built-this-round) |
| G3 | **The page-only passkey domain is not built** (same item, as a product: an opt-in "page-only signing" account on a dedicated registrable domain). | owner decision | as G2 |
| G4 | Moot since spec 111: the wallet's own key-record backup (whose simulation was one node's word) is gone with the key index. | moot | — |
| G5 | **Closed for the web core in 0.9.11.** CI's pinned container built different bytes from the macOS build, so the container's build is what is committed and served (#551, `b7bbd1271`, as [verify.md](security/verify.md) prescribes). `main` run 43775774188 at `1956617cf` rebuilt it byte for byte and attested it, and `gh attestation verify` passed for 0.9.11's core. The module's name changes with its source, so this row does not give it: `rust/pkg-web/vela_core_wasm_url.js` names the current file in `assets/wasm/`, and each later core is attested by its own `main` run (`gh attestation verify assets/wasm/<that file> --repo atshelchin/vela-wallet`; `mondaylabsltd/vela-wallet` for a run before the repository moved, spec 111 D13, [verify.md](security/verify.md)). Every later change to the core must keep `web-core-reproducible` green. | closed | [hardening R22-2](security/hardening.md#r22-2-reproducible-builds-review-1-9); [verify.md](security/verify.md) |
| G6 | **Closed by #558** (the gpui move to Zed v1.28.1), and moot since spec 111 D9 (no desktop app). The GPL-3.0 `zlog` / `ztracing` / `ztracing_macro` were linked into the desktop through the old gpui pin, accepted by the owner for 0.9.11 only. The pin is now Zed v1.28.1 (`e8bc16ac…`), which carries the Apache-2.0 relicense (zed `ac5af8b9`): the same gpui as the Zed release, as the owner chose — a commit Zed shipped, rather than the smallest move past the relicense. `zlog` is out of the desktop graph and `ztracing` / `ztracing_macro` are Apache-2.0; the three GPL exceptions are gone from `deny.toml`, and `cargo deny` passes without them. | closed | `deny.toml`; [hardening R22-1](security/hardening.md#r22-1-dependency-gates-review-1-10) |
| G7 | Moot since spec 111: SafeGenesisRegistry v4 (unaudited) served only multisig, which is removed. | moot | — |
| G8 | Moot since spec 111: the multisig mailbox server is no longer used by the wallet. | moot | — |
| G9 | An account saved unconfirmed before spec 111 can sign (it cannot receive until confirmed); an older build drops `identity`. (The multisig-member and iOS parts went with spec 111.) | open | [hardening "Round 22: left open"](security/hardening.md#round-22-left-open) |
| G10 | No allowance list or revoke screen. | planned | KNOWN-BUGS R22-PLAN-1 |
| G11 | **Moot since spec 111 B18** (the trusted page is retired; SignThis reads typed data with its own code). The signing page read Permit2's batch forms, `PermitBatch`, `PermitBatchTransferFrom` and `PermitBatchWitnessTransferFrom`, as generic typed data (caution, never green). It reads `PermitSingle`, `PermitTransferFrom` and `PermitWitnessTransferFrom` as the permit or transfer they are (the retired page's resolver; SignThis has its own). The wallet's own sheet and guard read both witness forms. Batch legs are judged by 2^128 alone. | open | [hardening "Round 22: left open"](security/hardening.md#round-22-left-open) |
| G12 | A relay older than CONTRACT v2 is priced on its own limits, not capped against the wallet's model. | open | [hardening §2](security/hardening.md#2-the-relays-settlementgas-is-capped-review-1-6) |
| G13 | No self-submit path: censorship by the relay is answered only by switching relays or running one. | open | [§5](#5-adversaries-and-outcomes) |
| G14 | CTAP security keys keep `getvela.app` in every build. | open (test builds only) | [hardening §6](security/hardening.md#6-test-builds-have-their-own-passkey-domain-review-0-1-follow-up) |
| G15 | Other `*.getvela.app` hosts (the relay; the index, ethereum-data, safe-genesis and currency hosts are no longer used by the wallet) must send `publickey-credentials-*=()` and the anti-framing pair; they are in other repositories. Domain controls (registry lock, DNSSEC, CAA, HSTS preload) are not documented. | owner item | [hardening §4](security/hardening.md#4-origin-hardening-review-1-1) |
| G16 | **Moot since spec 111 B18.** The trusted signing page and its launch pin are retired; SignThis's release versions are pinned instead. | moot | §6.7 |
| G17 | `eth_sendRawTransaction` from a dApp is forwarded to the node, not refused (it carries a transaction someone else signed; Vela signs nothing). | open, P2 | `rust/crates/vela-core/src/app/dapp_rpc.rs` |
| G18 | No CodeQL, secret scanning or SBOM. SignThis's extension ships as a hand-loaded zip, so fixes do not auto-update. | open | [§12](#12-build-and-release-verifiability) |
| G19 | No EIP-7702 stance, no migration to newer EntryPoint or Safe versions for existing accounts; the audits page names EntryPoint v0.7's interception issue. | open | [Audits & known issues](https://getvela.app/docs/security-audits) |
| G20 | **Moot since spec 111 D10 and D17.** There are no usage statistics, and the wallet has no AI-agent channel. | moot | [hardening §3](security/hardening.md#3-usage-statistics-are-opt-in-review-1-8) |
| G21 | Hold-to-confirm and the assistive path have not been walked on real hardware. (The phones' page path went with spec 111.) | open | [hardening R22-3](security/hardening.md#r22-3-the-signing-page-check-then-open-review-0-5) |
| G22 | Moot since spec 111: it concerned who can act for a multisig on a one-provider network. | moot | — |
| G23 | **The fee headroom is paid, not refunded**: a fee at the relay's published price is shown and signed 12.5 % above the quote (`fee_policy::FEE_HEADROOM_BPS`), and the relay keeps it. | accepted, documented | [hardening §18](security/hardening.md#18-round-22-follow-ups-one-provider-a-fee-that-moves-39) |
| G24 | **Closed by §41 (`f09326124`).** The parent-Safe guard walked a call's `to` or a typed-data `verifyingContract` only when it was `0x` and exactly 40 hex digits, while `primitives::parse_address` and the EIP-712 encoder (`rust/crates/vela-core/src/eip712.rs#pad_scalar`) read other spellings as addresses. Now arrival refuses every non-canonical spelling -32602 (`tx_request::is_canonical_address`) and the guards read addresses as the encoders do (`self_call_guard::normalise_address`); the vector's `at_arrival` cases replay it on every shell. | closed | [§6.2](#62-the-self-call-and-parent-safe-guards) |
| G25 | **Closed by spec 111.** Fetched ERC-7730 descriptors were neither signed nor hash-pinned; no descriptor is fetched any more, and only the built-in ones (`ClearProvenance::BuiltIn`) are "verified". | closed | [§6.1](#61-clear-signing-and-provenance) |
| G26 | **Closed by spec 111 (B3).** On a network Vela's curated lists cover with fewer than two providers, the other source came from the chain-data service's index. The public RPCs of that tier are now built into the core (`RpcSource::Builtin`, `rust/crates/vela-core/src/app/chain_rpcs.rs`), so no service names a corroborating source. Two endpoints of one backend under two registrable domains still pass `corroborate::independent` (G1). | closed | [§6.4](#64-two-provider-simulation-and-the-state-diff-guard); G1 |
| G27 | **getvela.app loads a third-party analytics script, and has no `script-src` CSP.** Rybbit's `https://tj.appsdata.org/api/script.js` is loaded, unpinned and without Subresource Integrity, on every page but `/chain-setup` (`app-web/getvela.app/src/routes/+layout.svelte`), and the site's CSP is `frame-ancestors 'none'` alone (`app-web/getvela.app/src/lib/security-headers.ts`). The Permissions-Policy keeps that script from using `getvela.app` passkeys, but whoever controls it can rewrite any page it runs on, including the download links and the docs that say how to verify a build. Leaving the tag off `/chain-setup` does not keep the script from that page's deployer key: the key is in the origin's `localStorage` (`app-web/getvela.app/src/lib/chain-setup/deployer-wallet.ts#STORAGE_KEY`), which the script can read from any other page of the site, and a client-side navigation to `/chain-setup` from a page that loaded the script keeps it running there. Recommended: remove it, or self-host a pinned copy with SRI, and add a `script-src` CSP. Not changed here: the site's inline SvelteKit scripts would first need kit's hash-mode CSP. | open | [§11](#11-privacy); [hardening §4](security/hardening.md#4-origin-hardening-review-1-1) |
| G28 | **Closed in code by spec 111; open in production until the site is redeployed.** The association files named the former phone apps (the Android upload key's app and the iOS app id), so whoever held those signing identities could have shipped an app the OS lets use `getvela.app` platform passkeys. Both routes and their pins are gone; a request for either file is answered 404 (`app-web/getvela.app/e2e/routing.e2e.ts`, `app-web/vela-wallet/e2e/pay-link.e2e.ts`). The deployed site serves the old files until the next deploy. | closed in code; owner item: deploy | [§4](#4-trust-assumptions); [VELA-2026-003](security/advisories/VELA-2026-003-passkey-app-association.md) |

Open bugs in the tracker are in [`docs/KNOWN-BUGS.md`](KNOWN-BUGS.md); the security-relevant ones
are SEC-PARENT-1, SEC-PARENT-2 and SEC-PARENT-3 (all fixed on this branch) and R22-PLAN-1.

---

## 14. Disclosure and advisories

How to report, response targets, safe harbour and scope: [`SECURITY.md`](../SECURITY.md) (GitHub
private vulnerability reporting first; `security@getvela.app` is listed but not confirmed; no PGP
key yet; **no bug bounty**). `security.txt` is served by both sites
(`app-web/getvela.app/src/routes/.well-known/security.txt/+server.ts`).

| ID | Issue | Fixed in | Published |
| --- | --- | --- | --- |
| [VELA-2026-001](security/advisories/VELA-2026-001-typed-data-preview-mismatch.md) | A typed-data request could preview one EIP-712 message and sign another | v0.9.6 | not yet |
| [VELA-2026-002](security/advisories/VELA-2026-002-parent-safe-authority.md) | A site connected to a Vela account could act for a Safe that account owns | `64da454d3`, not released; completed for non-canonical spellings by `f09326124` (G24, closed) | not yet; after the release |
| [VELA-2026-003](security/advisories/VELA-2026-003-passkey-app-association.md) | getvela.app's app-association files let development and demo apps request users' passkeys | site `0562c17bb`, deployed 2026-11-07 | not yet |

Internal incidents that put no user at risk: [`docs/security/incidents.md`](security/incidents.md).

---

## 15. Document changelog

| Date | Commit verified | Change |
| --- | --- | --- |
| 2026-11-09 | `fa6083c87` | First version (Round 23), following the outline of the 2026-11-07 internal review. Supersedes the whitepaper's "Threats considered" as the reference threat model. |
| 2026-11-12 | `41d0c60b2` | Round 22 follow-ups (§39): the one-provider rule and `SigningDisagreed` (§6.4, §7, G22); charged = shown with no livelock and the fee headroom (§6.9, G23); every unbounded grant held (§6.6). |
| 2026-11-12 | `dff291256` | Final review, docs and CI: re-stamped (§1); the association tests run in CI (§4); §6.2's guarantee limited to canonical addresses (G24); descriptors not signed or pinned (§6.1, G25); the chain index as second source (G26); getvela.app's analytics script and missing `script-src` (G27); "blocking" and the web core's attestation said as they are (§12, G5); G11 aligned with the page's code; a member's genesis read from its creation (§6.14, §40); a site's approved request counted without kind or network (§11). |
| 2026-12-06 | — (spec 111, `feat/slim-vela`, not re-stamped) | Slim Vela: phones, multisig, address book, dApp browser and the chain-data, rates and key-index services removed. §1–§5 rewritten for three surfaces and no data services; §6.1 built-in descriptors only; §6.4 without the multisig state-diff and authority reads; §6.5, §6.14 and §9 reduced to stubs; §6.12 is now sign-in verification (address first, keys read from Ethereum, Gnosis registry read only); §6.16 the activation gate; §8, §10, §11, §12 updated; G4, G7, G8, G22 moot, G25 and G26 closed, G28 added. Then D9: the desktop app removed too (§1, §2, §4, §6.7, §8, §11, §12, G6). Then the cleanup: §6.16 says what defends what (one node's `eth_getCode`, judged by the core's `activation_from_answer` through the wasm; the keys guarded by `keys_make_address` and `init_code_for_account`, which every web initCode now goes through), the removed fork tests are no longer cited (§6.4, §6.10, §6.13, §12), the association files are gone (§4, G28 closed in code). Then §6.16 (and §2, §3): "active" is no longer one node's word — two independent providers (`activation_from_answers`), or the wallet's own deploying receipt, or the person's own node by their choice; a lone answer or a disagreement is unknown and never cached. |
| 2026-12-07 | — (spec 111, `feat/slim-vela`, not re-stamped) | §6.12: a passkey no account here knows is first looked up by key in the Gnosis registry (`legacy_by_key_step`), its address derived from the unit's members and still read on Ethereum; several wallets are picked from a list; the registry unanswered offers Try again or the address; a not-yet-saved multi-key wallet can be added with every one of its passkeys (B14). §6.16: the activation is paid in ETH or a supported stablecoin (USDC, USDT, DAI, PYUSD), the card's button follows the live quote. Then D10: the web wallet's and extension's opt-in usage statistics removed entirely (§4, §11); their stored choice (`vela.analytics`) is a retired key, deleted on start. Then D11: the wallet never calls Elume (§6.7, §11) — its Elume client, the signing sheet's explanation block and the "Request explanations" endpoint are removed, and a stored Elume credential is a retired key, deleted on start. |
| 2026-12-14 | — (spec 111, `feat/slim-vela`, not re-stamped) | D16: §6.16 — *recoverable* defined (whitepaper 5.7) and the rule for every client (A.6); Vela's relay refuses a deployment off Ethereum while the sender has no code there (`-32040`, `-32041` when Ethereum cannot be read), as a guard, not a trust premise. The interface specifications VELA-RELAY-API-001, SIGNTHIS-PROTOCOL-001 and ELUME-API-001 (`docs/spec/`). |
| 2026-12-14 | — (spec 111, `feat/slim-vela`, not re-stamped) | §6.16 (and §2, §4): the client's rule now matches whitepaper A.13.9 — the relay's receipt is never proof of activation. The wallet's own deploying operation counts only as read through its own RPC pool: `UserOperationEvent` (success = 1) and `AccountDeployed` for its userOpHash and address, in one transaction, and the SafeProxy's code at the address (`activation::deployment_proves_active`); the events without the code are unknown. The "relay receipt" exception is removed. |
| 2026-12-14 | — (spec 111, `feat/slim-vela`, not re-stamped) | §6.16: the wallet's own Save on its way is unknown (`deployment_pending`), never not active — submitted less than ten minutes ago by the wallet's clock, its transaction not yet on the pool; the window is the wallet's own, so a relay that lies holds Save back ten minutes at most and never makes the wallet active. |
| 2026-12-14 | — (spec 111, `feat/slim-vela`, not re-stamped) | D15: Vela's Chrome extension removed. §1, §2, §4, §5: one shell, the web wallet; SignThis's own extension is a trust row of its own. §6.7: no shell confirms on its own; `in_vela` reads as SignThis and can no longer be chosen; the extension's own-confirm and own-domain paths are gone from the core. §6.15: no development package. §8: domain loss is answered by SignThis's extension, verified on every PR with the domain blocked. §12: the release attaches SignThis's extension, its `H` pinned. |
| 2026-12-15 | — (spec 112, `feat/slim-vela`, not re-stamped) | Keys and threshold: an account is m-of-n (default 1) and its keys can be changed by the account itself, Ethereum first, then each network brought in step. §3, §4, §5, §6.12, §6.16, §7, §8: the record is read by `safe_config::record_step` (current set on chain 1, founding set verified by the address; refusals `NotASafe`, `NotVelaSetup`, `FoundingMismatch`; `OwnerKind::Other` counted, never signed with); `KeysChanged` and `ForeignOwner` are gone; a compromised key is removed, on every network. |
