# 114 — New passkeys under rpId `signthis.getvela.app` (option C)

**Status:** implemented (2026-12-15) — core, wallet, VELA-ACCOUNT-001 and the whitepaper (§9); SignThis
by SIGNTHIS-PROTOCOL-002 (release `0f236eeb…`, pinned). §1–§8 record what was measured before the
implementation, and are kept as measured. **Not yet in production**: the wallet build, SignThis's 002
page at `signthis.getvela.app`, and the zone rules (owner). Branch `feat/slim-vela`. Follows spec 113
(option B, built) and spec 112 (key changes).

## Owner decisions (2026-12-15)

| # | Decision |
| --- | --- |
| C1 | **Option C.** Domains stay: website `getvela.app`, wallet `wallet.getvela.app`, trusted signer `signthis.getvela.app`. **Every newly created passkey uses rpId `signthis.getvela.app`.** Existing `getvela.app` passkeys are **legacy credentials**: still supported, never created again. Option B (spec 113) stays as defence in depth for legacy credentials. The website and the wallet do not move. The whitepaper will state legacy and new guarantees separately (later phase). |
| C2 | **One rpId per wallet, never mixed.** All keys of a wallet belong to one rpId. The rpId is recorded per key **set**: Ethereum's current set has one rpId, the founding set has one rpId, and the two differ after a migration (both are recorded: founding keys still sign deploy + update on undeployed networks). The core refuses any key change whose resulting set mixes rpIds (an added key must be of the wallet's rpId). |
| C3 | **Migration legacy → new is one atomic key change** on Ethereum that replaces every legacy key with `signthis.getvela.app` keys (adds the new keys, removes every legacy one, sets m) in a single operation signed by m legacy keys. Every other network follows with one operation too (deployed: the whole swap, signed by that network's current legacy keys; undeployed: the legacy founding initCode + the same swap, signed by founding legacy keys). Each network is all-legacy or all-new at every moment. |
| C4 | **Legacy `getvela.app` passkeys are used only in the SignThis Chrome extension.** The web SignThis at `signthis.getvela.app` uses only rpId `signthis.getvela.app` and refuses a request for `getvela.app` before any WebAuthn call, with a short, calm reason pointing to the extension. |

## Summary

| # | Item | Verdict | Key evidence |
| --- | --- | --- | --- |
| 1 | Contracts ignore rpIdHash and origin; address = f(keys, m) | **holds** | `fork_signthis_rp_id.rs`: factory accepts 15 rpId × origin combinations, refuses no-UV / other message; new-rpId account deploys and signs (tx `0x5001a820…`, `0xa95ab3ca…`); real Chromium assertions (web and extension, `signthis.getvela.app`) valid on chain |
| 2 | Extension serves `signthis.getvela.app`, domains gone; both rpIds | **holds with condition** (one rpId at a time today: SignThis change needed) | `signthis-extension-rp-id.e2e.ts` 2.1 permission matrix, 2.2 signs for the new rpId with every `getvela.app` name unresolvable; `wrong_rp`/`rp_id_differs` for the other rpId |
| 3 | Migration legacy → new, address unchanged | **holds with condition** (atomic batch works; unsaved wallets cannot migrate; extension-only after C4) | 1-of-1 tx `0x1e3aab21…`, 2-of-3 tx `0x81eb651c…` (one operation each); new keys sign; legacy `AA24 signature error` |
| 4 | Legacy founding keys on undeployed networks | **holds with condition** (residual on every network not updated, forever; needs owner decision O3) | chain-137 fork: removed legacy key deploys and moves 0.9 ETH (tx `0x4d783469…`); update closes it (tx `0x6e9a729b…`), then `AA24`; deployed 2-of-3 network updated in one op (tx `0xb28c9e70…`) |
| 5 | Browser alone refuses the new rpId everywhere but SignThis (incl. N1b/N1c) | **holds** | `signthis-rp-id-boundary.e2e.ts` item 5: every path `SecurityError`, authenticator untouched; control `x.signthis.getvela.app` signs → inventory check added |
| 6 | No Related Origins for `signthis.getvela.app` | **holds** | production `404` (2026-12-15 07:27 UTC); SignThis test, zone rule `vela_spec114_no_related_origins_signthis`, probe check; control: a list naming the wallet lets it sign; blocked → `SecurityError` |

Commands (all local; forks are anvil on Ethereum mainnet at block 26,634,153, the "137" fork is
Ethereum with `--chain-id 137`):

```text
anvil --fork-url https://eth.drpc.org --port 18645 --hardfork osaka
anvil --fork-url https://eth.drpc.org --port 18646 --hardfork osaka --chain-id 137
VELA_FORK_RPC=http://127.0.0.1:18645 VELA_FORK_RPC_137=http://127.0.0.1:18646 \
  cargo test -p vela-core --features crux --test fork_signthis_rp_id -- --nocapture --test-threads=1
cd app-web/vela-wallet && VELA_E2E_PORT=4184 npx playwright test -c playwright.isolated.config.ts \
  e2e/signthis-rp-id-boundary.e2e.ts e2e/signthis-extension-rp-id.e2e.ts e2e/signing-boundary.e2e.ts --project=chromium
cd services/signthis && bun test dev/no-related-origins.test.ts
```

Chromium is Playwright's build (159). The fork transactions are local; their hashes identify them
in the run's output, not on any public chain.

## 1. Contracts, rpIdHash, address derivation

**Claim.** Safe's passkey module v0.2.1 checks neither `rpIdHash` nor `clientDataJSON.origin`; the
account address depends only on the public keys and m. So a `signthis.getvela.app` key is, on chain,
exactly a `getvela.app` key.

**Method.**

- Source: `safe-global/safe-modules` tag `passkey/v0.2.1`, `modules/passkey/contracts/libraries/WebAuthn.sol`
  (SHA-256 `f70f06ed…2fea`). `verifySignature` builds `clientDataJSON` as
  `{"type":"webauthn.get","challenge":"<b64url(challenge)>",<clientDataFields>}` and checks only
  `authenticatorData[32] & 0x04` (UV) and the P-256 signature over
  `authenticatorData ‖ sha256(clientDataJSON)`. Bytes 0–31 of `authenticatorData` are copied into
  the signed message and never compared; `clientDataFields` (where `origin` lives) is caller-supplied.
  `SafeWebAuthnSignerFactory.getSigner` = CREATE2 over `(singleton, x, y, verifiers)`; Vela's
  address is `compute_safe_address_m_of_n(keys, m)` — no rpId parameter anywhere.
- Deployed bytecode, on the Ethereum fork, `rust/crates/vela-core/tests/fork_signthis_rp_id.rs`:
  - `the_chain_reads_neither_rp_id_hash_nor_origin`: `SafeWebAuthnSignerFactory`
    `0x1d31F259…1195` `isValidSignatureForSigner` (the singleton every proxy and the shared signer
    use) accepts one key's assertion for rpId ∈ {`getvela.app`, `signthis.getvela.app`,
    `evil.example`} × origin ∈ {SignThis web, SignThis extension, `https://getvela.app`,
    `https://wallet.getvela.app`, `https://evil.example`} — 15 of 15; refuses it with flags `0x01`
    (no UV) and over another message.
  - `a_new_rp_id_account`: a 1-of-1 account whose key is a `signthis.getvela.app` passkey deploys
    and signs from `https://signthis.getvela.app` (tx `0x5001a8208fa53f261dc5eb9a7ced24e00253c12b594ef1235c47c25c2e5660c7`)
    and from the extension's origin (tx `0xa95ab3ca09b9851e706776cdee768cc564d1550ead9ce94e9a73abadbb0297c1`).
  - `the_contracts_would_take_a_mixed_set` (**evidence for C2's refusal, not a product path**): a
    legacy 1-of-1 adds a `signthis.getvela.app` key (the core builds it: it cannot tell), then signs
    with each key alone and with both in one m = 2 signature (tx `0x15d94572…4282`). The chain will
    not stop a mixed set; only the core can.
- Real browser assertions, verified by the deployed contract with an independent script (viem only,
  no Vela code; scratch): Chromium's answers for rpId `signthis.getvela.app` from SignThis's web page
  (`signthis-rp-id-boundary.e2e.ts`, decision 2) and from the extension, and for `getvela.app` from
  the extension (`signthis-extension-rp-id.e2e.ts` 2.2), each `isValidSignatureForSigner` →
  `0x1626ba7e`; with one byte of `authenticatorData` changed → `0x00000000`.
  `sha256("signthis.getvela.app")` = `45c357b658579644b1acfe1ee3c54c723c8dd85cf64847059004eacba0fe284b`.

**Verdict: holds.**

**What implementation must do — every place that assumes rpId `getvela.app` or one rpId per
account** (C2: the rpId belongs to a key set; a wallet has one current rpId and one founding rpId):

| Area | Where | Assumes | Change |
| --- | --- | --- | --- |
| core | `signthis/pins.rs:39` `RP_ID = "getvela.app"` | the default rpId of every request (create, sign-in, discovery) | two constants, `LEGACY_RP_ID` and `RP_ID` = `signthis.getvela.app`; `create` always uses `RP_ID` |
| core | `signthis.rs:186-249, 453, 473` `for_rp()`; `signthis/answer.rs:429` (rule 3 `signer.rpId`), `:506` (rule 6 rpIdHash) | one rpId per request — fine; the request's rpId must be the rpId of the **set** being asked (current set; founding set for an undeployed network's first operation) | take the rpId from the set; rules unchanged |
| core | `signthis/answer.rs:41` `accept_discovery` with `pins::RP_ID` | sign-in "who are you?" discovers only `getvela.app` keys | discover `signthis.getvela.app` on the web; legacy discovery only through the extension (C4) |
| core | `app/mod.rs:256` `Account.signing_domain`; `:922` `new_signing()` → `APP_DOMAIN`; `app/create_wallet.rs:227,445,675,967`; `app/login.rs:1011,1309` | the account's one rpId, always `getvela.app` | `founding.rp_id` and `current.rp_id` (or `rp_id` on `StoredFounding` and the current `OwnerSet`); absent = `getvela.app` (every account made before C1); sign-in records the rpId of the key that signed in |
| core | `app/mod.rs:1238` `domain_of_origin` folds `*.getvela.app` into `getvela.app`; `service_defaults.rs:407` `web_relying_party_id` maps `*.getvela.app` → `getvela.app` | `signthis.getvela.app` reads as legacy | stop folding the SignThis host; the shell's rpId is not the key's rpId |
| core | `signing_venue.rs:51,148,157,297,336,348` `APP_DOMAIN`, `is_app_domain`, `is_custom_domain`, extension only for `getvela.app` | new rpId = "custom domain" | both Vela rpIds first-party; C4: legacy → extension only, new → web or extension |
| core | `safe_keys.rs` `build_key_change` / `KeyChange::AddKey { key }` | a key is a bare public key | `AddKey` carries the key's rpId; refuse a result that mixes rpIds (C2); a migration change = whole-set replacement (C3), one batch |
| core | `safe_keys.rs:430` `dummy_signature(.., rp_id, client_data_fields, ..)`; wallet `safe-transaction.ts:2877-2893` hardcodes rpId `getvela.app` and origin `https://getvela.app` | gas only (rpIdHash is 32 bytes either way) | pass the set's rpId; use the real origin (`https://signthis.getvela.app` is 9 bytes longer than `https://getvela.app`: today's dummy already under-counts calldata — an existing, separate gap) |
| core | `registry_chain.rs:51,337` Gnosis registry `Unit.rpId` | legacy passkey-only sign-in | stays legacy-only (`getvela.app`); record `getvela.app` for keys found there |
| core | `signthis/endpoints.rs:188-200,292,393` `compatible()` | endpoint per account rpId | per set rpId; `signthis.getvela.app` serves only `signthis.getvela.app` (C4) |
| core tests/vectors | `tests/vectors/signthis/{answers,requests,ceremonies,channels}.json`, `rules/rp-id.json`, `spec_account_001.rs:299-309`, `signthis_answer.rs`, `app_login.rs`, `app_create_wallet.rs`, `spec_112_account_keys.rs` | `"rpId":"getvela.app"` | add `signthis.getvela.app` cases, a migration vector, a refused mixed change |
| spec | `docs/spec/VELA-ACCOUNT-001/parameters.json:19` `rpIdDefault` | one rpId | `rpId` (new) + `legacyRpIds`; vectors.json mOfN / networkUpdate / walkthrough carry `getvela.app` (keep; add new-rpId ones) |
| spec | `scripts/spec/independent-client.mjs:343-344, 445, 454, 470, 658` | `rpIdDefault`, origin `https://getvela.app`, endpoint host under the rpId | per-set rpId; the walkthrough check "endpoint host under the rpId" holds for `signthis.getvela.app` (host = rpId) |
| whitepaper | `app-web/getvela.app/src/content/docs/whitepaper.md` A.2 (269-288), A.9 (535, 546), A.10 (550-580), A.11 (596, 606), A.13 (637, 644, 654, 669, 839, sample answers 876/936/1016/1054); zh the same | rpId `getvela.app`, "fixed for good at creation" | legacy vs new guarantees (C1); rpId per set; migration (C3); extension-only legacy (C4) — later phase |
| wallet | `passkey.ts:19,113-166` `relyingPartyId()` (`__VELA_WEBAUTHN_PROXY_RPID__`), `directCeremonyRefused` | the shell's rpId; refusal already covers names under `getvela.app` (so `signthis.getvela.app` too) | keep the refusal; the key's rpId comes from the set |
| wallet | `sign-challenge.ts:326,593` `rpId: plan.domain`; `keys/new-key.ts:132` `rpId: account.signing_domain`; `signthis-ceremony.svelte.ts:359` (no rpId → core default) | one account rpId | the set's rpId; a new key = `signthis.getvela.app`; a migration builds the whole set |
| wallet | `settings/+page.svelte:511,539`, `SigningDetail.svelte:47,109` | "custom domain" = anything but `getvela.app`; extension only for `getvela.app` | both Vela rpIds first-party; legacy = extension only (C4) |
| SignThis | `src/page/settings.ts:12,15` one stored rpId, default `getvela.app`; `extension.ts:61-136` one host permission, the old one revoked on change; `core/request.ts:203-210` string `pageRpId` → `rp_id_differs` | one rpId per extension | §2 |
| SignThis | `src/page/asker.ts:38-54` `isSiteOf`; CHANNELS §2.1 | `wallet.getvela.app` is a site of rpId `getvela.app`, **not** of `signthis.getvela.app` | measured: every wallet request for a new key shows "⚠ This request comes from https://wallet.getvela.app, which is not a site of signthis.getvela.app." — owner decision O2 |
| SignThis docs | DEPLOY §1.2 (Vela's copy signs for `getvela.app`), §1.3 step 3-4, §2; `deployments/getvela.wrangler.jsonc:11` comment; README §3 identities table | `getvela.app` | §2 and §6 below |
| ops | `infra/cloudflare/getvela-zone-guard.json`; `scripts/ops/check-signing-boundary.mjs` | apex-only Related Origins block; probe asks `getvela.app` only | done here (§6); the probe's browser column still asks only `getvela.app` (the hermetic suite covers the new rpId) |

## 2. Chrome extension, both rpIds, domain-independent recovery

**Claim.** The SignThis extension can sign for `signthis.getvela.app` with every `getvela.app` name
unresolvable, and one extension can serve both rpIds.

**Method.** `app-web/vela-wallet/e2e/signthis-extension-rp-id.e2e.ts`: the extension built from
`services/signthis` (id `akjipodoldpmankbgdefhiljmfjeemhl`, `H` `624cc5a6…131f`, the pinned launch
version), host permission granted at install (headless Chrome cannot answer the prompt; the three
page files untouched); every request to `getvela.app` or a name under it aborted as
`namenotresolved`; the requester a page of its own (`https://requester.example`, nothing of Vela's).

**Evidence.**

- 2.1, `navigator.credentials.get` from `chrome-extension://…/sign.html`:

  | Host permission | rpId `signthis.getvela.app` | rpId `getvela.app` |
  | --- | --- | --- |
  | `https://getvela.app/*` | SecurityError | allowed |
  | `https://signthis.getvela.app/*` | allowed | SecurityError |
  | both | allowed | allowed |
  | `https://*.getvela.app/*` | allowed | allowed |
  | none | SecurityError | SecurityError |

  So one extension can hold both, with two exact permissions. The wildcard pattern also counts
  (it covers both hosts): DEPLOY §2's "a permission for a subdomain or for a parent domain does not
  count" is inaccurate for a wildcard pattern and should be corrected (a clarification). SignThis
  should still ask for the two exact hosts, not the wildcard (the wildcard would also cover any
  future host under `getvela.app`).
- 2.2, SignThis itself, rpId setting `signthis.getvela.app`: a SafeOp transfer for a
  `signthis.getvela.app` key is signed on the extension's click; the answer, checked here:
  `signer.rpId` `signthis.getvela.app`, rpIdHash `45c357b6…`, UV, origin
  `chrome-extension://akjipodoldpmankbgdefhiljmfjeemhl`, P-256 valid — and valid on chain (§1).
  A request for `getvela.app` is answered `{"code":"wrong_rp","reason":"rp_id_differs"}` before
  anything is asked. With the setting switched to `getvela.app`, the legacy key signs (valid on chain).

**Verdict: holds with condition.** Chrome allows both; **SignThis today holds one rpId** and
answers the other `wrong_rp`. Recovery from an address alone with the domains gone works for both
kinds of key **through the extension only** (no web page can use either rpId without the domain;
none other than the extension was ever possible for that case), and through an independent client
that takes the extension's answer (`clientDataJSON` + `authenticatorData` + signature are all a
client needs; verified on chain by a viem-only script). With C4, legacy keys have **no** path but
the extension, domains up or not.

**What implementation must do.**

- SignThis extension: hold a **set** of rpIds, default {`getvela.app`, `signthis.getvela.app`},
  each with its own exact host permission (asked on a click, both at once on first use); a request
  is served when its rpId is in the set and permitted (`core/request.ts` already accepts a
  function `pageRpId`; pass `named => set.has(named) ? named : null`); settings show the set,
  adding/removing one rpId at a time; never revoke one when adding another.
- SIGNTHIS-PROTOCOL-001: DEPLOY §2 ("In the extension, a request whose `rpId` differs from the
  extension's is answered `wrong_rp`") changes to "is not one of the extension's rpIds". This only
  **accepts more**: no v1 request or answer changes meaning and none that v1 accepts is refused, so
  under README §8 it is a **clarification within v1**: edit DEPLOY.md (and .zh), append a revision
  to `normative.json` (new SHA-256 of the three files, a note naming spec 114), add an amendment
  line to README §8 and update README §3's identities table. The page's bytes change, so it is a
  new release `H`: add to `releases.json`, the core's pins (`signThisExtensionVersions`) and the
  wallet build — the old `H` stays accepted.
- README §3 / DEPLOY §1.2: Vela's web deployment signs for `signthis.getvela.app` only (C4, see §5).
- The core and wallet: legacy keys route to the extension only; the venue choice and copy must say
  so (C4).

## 3. Migration legacy → new via key rotation (spec 112)

**Claim.** A legacy account moves to `signthis.getvela.app` keys in one operation on Ethereum,
address unchanged; the new keys sign; the legacy keys are refused.

**Method.** `fork_signthis_rp_id.rs` `legacy_accounts_migrate_to_new_keys`, with the core's own
`safe_keys::build_key_change` (applied in sequence into one MultiSend batch, `own_key_change`
checked) and `signature_progress`.

**Evidence.**

- (a) Legacy 1-of-1 `0xacF8713b…046B`: `ReplaceKey { owner: SafeWebAuthnSharedSigner, key: new }` —
  one `swapOwner` — signed by the legacy key: tx `0x1e3aab2164e4333953a4ceae8b321fbf25080a54e3b7c3b0812304c95dd8d317`.
  Record after: one owner, the new key's proxy; `key0` (the legacy key) stays in the shared
  signer's storage (K4). The new key signs: tx `0xf7488a16…6bba`. The legacy key: `AA24 signature error`.
- (b) Legacy 2-of-3 `0xB89279B0…577b`: one operation = `createSigner` + `addOwnerWithThreshold` for
  three new keys, then `removeOwner` ×3 for the legacy ones (shared signer included), m = 2
  throughout — signed by 2 legacy keys: tx `0x81eb651cf0362f35d02d30a168e971a51d57b817140a65b4bb790e661977b710`.
  After: 2 of 3, all signer proxies of new keys. Two new keys sign (from the extension's origin):
  tx `0xfd687f98…1ff87`. Two legacy keys: `AA24 signature error`. The core counts a removed key
  as `not_a_signer`.
- (c) A legacy account not saved to Ethereum: `record_step` → `NotDeployed`, `plan_updates(None)` →
  `NotSavedOnEthereum`: no key change is possible (K5). Recreating it with a new key gives another
  address (`0x8dBcB735…` vs `0x172277F1…`).

**On atomicity (C3).** The batch passes through mixed intermediate states **inside one
transaction** (adds first, then removes — Safe's linked list: `addOwnerWithThreshold` inserts at the
head, so each `removeOwner`'s `prevOwner` is computed on the list as it stands after the adds;
`build_key_change` applied in sequence does exactly that, and the fork proves the encoding). No
intermediate state is ever on chain: the operation succeeds whole or reverts whole. For 1-of-1 the
single `swapOwner` has no intermediate state at all. Recommended exact sequence, one MultiSend:
for each new key `createSigner(x, y, 0x100)` + `addOwnerWithThreshold(proxy, m_current)`; then for
each legacy owner `removeOwner(prev, owner, min(m_target, owners_left))`; then
`changeThreshold(m_target)` if still different. (Spec 112 B5's `networkDiff` is the same order.)
Removing the shared signer as an owner is fine: it leaves key 0's configuration in storage (K4).

**Verdict: holds with condition.**

- Address preserved only for a wallet **saved to Ethereum**. A legacy wallet never saved has no
  record to change. The product must: if it holds nothing on any network, offer "Create a new
  wallet" (new passkey, new address) and stop showing the old one as usable; if it holds funds,
  save it to Ethereum first (signed by its legacy key — through the extension under C4; it costs
  mainnet gas), then migrate — or send the funds to a new wallet (also signed by the legacy key
  per network, through the extension).
- After a migration that removes every founding key, the founding set is **no longer derivable**
  from Ethereum's owners (`record.founding == None`); it must come from `SafeSetup` at the
  deployment block (B1/B13) or from the stored account's `founding` (B14). Without it, other
  networks' legacy owners resolve to `Other` and the update plan cannot sign (seen on the fork:
  4b first failed exactly so). The wallet must have the founding set stored or read **before**
  it submits the migration.
- Under C4 every legacy signature — the migration itself, each other network's update, saving an
  unsaved wallet — needs **desktop Chrome ≥ 122 with the SignThis extension** (self-distributed,
  load-unpacked, since there is no store listing). **Excluded until they use such a browser:** a
  person with only a phone (iOS Safari, Android Chrome — no extensions), Safari or Firefox on a
  computer, or a managed Chrome that forbids unpacked extensions. Their legacy wallet cannot sign
  at all under C4 — not even to move funds — until then. A legacy passkey synced to the platform
  (iCloud Keychain, Google Password Manager) or on a phone reachable by hybrid (QR) may be usable
  from desktop Chrome's extension page; **untested** here (the virtual authenticator bypasses that).
  What the wallet must say (owner rule: precise, calm, short), e.g. "This wallet uses an older
  passkey. It can sign only in the SignThis extension for Chrome on a computer. Open Vela there to
  move it to a new passkey." — shown wherever the legacy wallet would sign, and on sign-in.

## 4. Legacy founding keys on networks where the account is not deployed

**Claim.** After migration on Ethereum, the legacy founding keys still control the address on any
network where it is not deployed; spec 112's update plan closes each network.

**Method.** `fork_signthis_rp_id.rs` `legacy_keys_on_other_networks`, second fork (Ethereum state,
`--chain-id 137`).

**Evidence.**

- (a) Legacy 1-of-1 `0x78e44F67…4a1d`, migrated on Ethereum; 1 ETH arrives on chain 137, where it
  is not deployed. `plan_updates` → `NeedsDeployAndUpdate` (signers: the founding set).
  (i) The removed legacy key alone deploys the account there (founding initCode) and moves 0.9 ETH
  out: tx `0x4d7834694443368d228afefb2f57f69ee82754fe45b41a84cfc22809b93f652e` (state reverted after).
  (ii) The update — founding initCode + the swap to the new key, one operation, signed by the
  legacy founding key: tx `0x6e9a729b92329379e52e8807e8ffc48d5517f8274edf75b71e8451dcf5037b3b`; the
  plan then reads `InStep`; the legacy key → `AA24 signature error`; the new key signs (tx `0x30d00d53…`).
- (b) Legacy 2-of-3 `0x6152d498…F29C` deployed on Ethereum **and** chain 137, migrated on Ethereum
  (one operation); chain 137 → `NeedsUpdate`, signers = chain 137's legacy keys; one operation of 9
  self-calls signed by 2 of them: tx `0xb28c9e7040f870b587b4c2b539f06226f6f9050035c6546b934918c8cf28f3ca`
  → `InStep`, all-new; legacy keys `AA24`; two new keys sign (tx `0xbfadb00c…`).

**Verdict: holds with condition.** The update plan closes every network it is run on, in one
operation per network, each network all-legacy or all-new at every moment (C3). What remains:

- **The residual window is per network and unbounded in time**: on every EVM network where Safe
  v1.4.1, the 4337 module and passkey module v0.2.1 exist at their deterministic addresses and the
  account is not yet deployed-and-updated — built-in networks not yet updated, custom networks,
  and **every future network** — the legacy founding keys can deploy the address and spend what
  was sent there, forever. Nothing on Ethereum can revoke that.
- **The founding keys are also the only way to deploy the address on a new network** (initCode =
  founding set; the first operation validates against it). Deleting the legacy passkey after
  migration closes the residual and also makes the address undeployable on any network not yet
  done — funds sent there are lost. Owner decision O3.
- Is a legacy founding key compromised through a `getvela.app` host a real risk there? **Yes, but
  narrow.** Re-tested here (`signing-boundary.e2e.ts`, both `KNOWN HOLE` tests still pass on
  this branch): a compromised wallet build gets a verifying `getvela.app` assertion through an
  `about:blank` popup (N1b) or a `blob:` page (N1c) despite the zone header; so does any page of
  `signthis.getvela.app` (§5 control). It still needs the person to approve a passkey prompt
  naming `getvela.app`. Under C4 no legitimate web page ever asks for `getvela.app`, so such a
  prompt is itself out of the ordinary — but people approve prompts. The funds exposed are those on
  networks not yet updated.

**What the wallet must do.** Make migration one task (K7, C3): Ethereum first, then **every
built-in network** — deployed ones updated with their own (legacy) keys, undeployed ones deployed
from the founding set and updated in the same operation — all in the same extension session while
the legacy keys are at hand; show per network "all-new / needs updating"; Receive warns on any
network not updated (B17) and refuses to show the address on one with funds at risk unless the
person confirms; after every built-in network is all-new, say plainly what keeping or deleting the
old passkey means (O3).

## 5. Browser-enforced isolation, including N1b/N1c

**Claim.** With a `signthis.getvela.app` credential, no page outside `signthis.getvela.app` can use
it — the browser alone, no zone layer — including the pages spec 113's zone could not reach.

**Method.** `app-web/vela-wallet/e2e/signthis-rp-id-boundary.e2e.ts`: spec 113's hermetic world
(`e2e/zone/edge.ts`, TLS ended locally, Chromium 159) with **every zone control off**; the wallet
build compromised (attacker module, its own `Permissions-Policy` allowing passkeys, no page CSP);
a virtual authenticator holding a `signthis.getvela.app` key and a legacy `getvela.app` key in every
page; each refusal asserts no assertion event and an unchanged sign count.

**Evidence** (12 tests, all pass; run with spec 113's suite, the extension suites and `signthis-extension-domain.e2e.ts`: 31/31 on 2026-12-15):

| From | `get` / `create` for rpId `signthis.getvela.app` |
| --- | --- |
| `wallet.getvela.app` page, plain call and on a click | `SecurityError: The relying party ID is not a registrable domain suffix of, nor equal to the current domain…` |
| its `srcdoc` and `about:blank` iframes (feature delegated) | SecurityError |
| its `about:blank` popup (N1b) | SecurityError (get and create) |
| its `blob:` popup and a `blob:` navigation (N1c) | SecurityError |
| a page its service worker serves (`/__evil`) | SecurityError |
| `getvela.app`, `vela-relay-cf.getvela.app`, `sign.getvela.app` | SecurityError |
| **control** `https://signthis.getvela.app` | assertion, verifies; `create` succeeds |
| **control** `https://x.signthis.getvela.app` (a host under it) | assertion, verifies |
| control, same wallet page, rpId `getvela.app` | assertion (only the zone header stops it, and not in N1b/N1c) |

N1b and N1c, spec 113's open holes, **do not exist for new keys**: the browser refuses by origin,
which no same-origin trick changes. They remain for legacy keys (re-tested, §4).

**Host under the signing host.** Any `*.signthis.getvela.app` host could use the new rpId. None
exists (production 2026-12-15: `x.signthis.getvela.app` does not resolve; a `*.getvela.app` DNS
wildcard would not cover it, since `signthis.getvela.app` exists as a node). Added:
`scripts/ops/lib/zone-rules.mjs` `namesUnderSigningHost` and, in `check-signing-boundary.mjs`, a
failure for any host **or DNS wildcard** at or under `signthis.getvela.app` in the inventory
(Workers domains, Pages domains, DNS records — with the owner's token; the test of the helper is in
the e2e suite).

**C4 — the web SignThis refuses `getvela.app`.** Not built (verification only). The suite carries
it as `test.fail('PENDING: the web SignThis refuses a request for rpId getvela.app, before
WebAuthn')`: it fails today (SignThis accepts the request and offers to sign) and will turn red the
day the refusal is built, to drop the mark. Its control: **any page of `signthis.getvela.app` can
use rpId `getvela.app`** (the browser allows a suffix); so C4 at SignThis is a rule of SignThis's
code, enforced by its pinned release, not by the browser — a compromised SignThis deploy still
reaches legacy keys. Option B's zone header already denies `publickey-credentials-*` on every host
but `signthis.getvela.app`; with C4 no legitimate web page asks for `getvela.app`, and legacy keys
are reachable only by the extension (host permission), by SignThis's own host (by its code), and by
N1b/N1c on any host under `getvela.app` that serves script — re-tested: still open.

Also measured: the web SignThis signs a new-key transfer asked by the wallet, and says **"⚠ This
request comes from https://wallet.getvela.app, which is not a site of signthis.getvela.app."**
(CHANNELS §2.1) — on every signature of every new wallet. See O2.

**Verdict: holds.**

## 6. Related Origins

**Claim.** `https://signthis.getvela.app/.well-known/webauthn` is absent and can never list the
wallet.

**Method and evidence.**

- Production, 2026-12-15 07:27 UTC: `signthis.getvela.app/.well-known/webauthn` → **404**;
  `getvela.app/.well-known/webauthn` → 404. The probe (`check-signing-boundary.mjs`, no token) now
  reports it for both: `signthis.getvela.app | 200 (.well-known/webauthn 404) | … | PASS`.
- SignThis: `services/signthis/dev/no-related-origins.test.ts` (in `bun test`): the build (with and
  without the site) writes no `.well-known` file and no `_headers`/`_redirects` rule naming one;
  every deployment config (`wrangler.jsonc`, `deployments/*.jsonc`) is static assets with no Worker
  code, no `run_worker_first`, and `not_found_handling: "none"` (a missing path is a 404, never a
  fallback page).
- Zone: `infra/cloudflare/getvela-zone-guard.json` rule `vela_spec114_no_related_origins_signthis`
  blocks `signthis.getvela.app/.well-known/webauthn` (`zone-guard.mjs --plan` lists it; not applied
  — owner applies, with spec 113's rules).
- Hermetic (`signthis-rp-id-boundary.e2e.ts`, item 6): **control** — SignThis's origin serving
  `{"origins":["https://wallet.getvela.app"]}` lets the compromised wallet get a verifying
  assertion for `signthis.getvela.app` (origin `https://wallet.getvela.app`); with the zone's
  firewall rules on (header transform off, so the rule acts alone) the same list is blocked at the
  edge (`vela_spec114_no_related_origins_signthis` in the edge log) and the call is `SecurityError`;
  with the file absent, `SecurityError` (item 5).

**Verdict: holds.**

## 7. What the passkey prompt shows; browsers not tested

- **Prompt.** Untested: Chrome's virtual authenticator bypasses every OS and browser prompt. By
  WebAuthn, the platform names the rpId: new passkeys will be shown as **`signthis.getvela.app`**
  (create: SignThis's `rp.name` plus the rpId; get: the rpId), legacy ones as `getvela.app`. The
  prompt never shows the transaction (spec 113 §1.1). In the passkey managers (iCloud Keychain,
  Google Password Manager) the new credentials are listed under `signthis.getvela.app`, apart from
  the legacy ones — the person may see two entries for one wallet during a migration.
- **Browsers.** Chromium 159 only. **Safari and Firefox untested** (the local world cannot give them
  a certificate without errors, spec 113 §4.1). Firefox does not ship Related Origin Requests, so §6
  is moot there; the origin rule of §5 is WebAuthn Level 1 and every browser applies it. The
  extension is Chrome ≥ 122 only. Hybrid (phone by QR) from an extension page: untested.

## 8. Trust that remains

1. **Whoever controls `getvela.app`'s DNS or the Cloudflare account controls
   `signthis.getvela.app`** — and so can serve a page that asks the new passkeys to sign. Option C
   narrows who can (one host instead of every host under the domain), it does not remove the domain.
2. **SignThis's deploy at `signthis.getvela.app` is the TCB** for new keys on the web: what it serves
   is what signs. Its pinned release, the requester's hash check and origin check (README §4) bound
   it; a swapped page still signs as that origin (DEPLOY §3).
3. **The extension removes DNS** for people who install it: measured, it signs for both rpIds with
   every `getvela.app` name unresolvable (§2). It is Chrome desktop only, self-distributed.
4. **Legacy keys keep spec 113's position**: any script-serving host under `getvela.app` can reach
   them through N1b/N1c; C4 and the zone header narrow, not close, it.
5. **The chain enforces neither rpId nor origin** (§1). One-rpId-per-wallet (C2) is the core's rule
   only; a third-party client could build a mixed set and the chain would accept it.
6. **Legacy founding keys control the address on every network not updated, forever** (§4).

## Owner decisions needed

| # | Question | Recommendation |
| --- | --- | --- |
| O1 | **Decided and built (2026-12-15)**: both layers — the wallet/core never route a `getvela.app` request to a web page (`endpoints::compatible`, `signing_route`, answer rule 3: extension origin only), and SignThis's page enforces it from **SIGNTHIS-PROTOCOL-002** (`0f236eeb…`). Was: **C4 at the page vs SIGNTHIS-PROTOCOL-001 §8.** DEPLOY §2 says the web page signs for the request's rpId when its host is under it; refusing `getvela.app` on the web refuses a request v1 accepts, which README §8 says is protocol v2 and a **new identifier**, not a revision. It cannot be a Vela-instance-only policy without a different build: every deployment serves the same bytes (DEPLOY §1.6), `H` included. | Two layers. Now, within v1: the requester profile (README §4.1) gains "a requester of Vela accounts never opens a web endpoint for a `getvela.app` key; legacy keys go to the extension" — an amendment that changes no message (and the wallet/core enforce it). Then, for the page itself: **SIGNTHIS-PROTOCOL-002**, whose one normative change is DEPLOY §2's web rule ("a web deployment signs for its host name only"), messages otherwise unchanged; v1 stays published and pinned releases stay valid. Not a v1 revision of `normative.json`. |
| O2 | **Decided and built (2026-12-15)**: SIGNTHIS-PROTOCOL-001 amendment 3 — a postMessage requester that is not a site of the rpId is stated as a plain line ("Request from https://wallet.getvela.app."), not a caution. Was: **SignThis's caution for the wallet.** `wallet.getvela.app` is not a site of rpId `signthis.getvela.app`, so every new-key signature from the wallet shows "⚠ … not a site of signthis.getvela.app" (measured). | CHANNELS §2.1: when the rpId is the page's own host name, a site of the rpId is any host under the rpId's parent domain (here `*.getvela.app`). A display rule, no message changes meaning: a v1 clarification (`normative.json` revision). Or accept the caution as accurate and say so in the wallet. |
| O3 | **Decided (2026-12-15)**: migration updates every built-in network, and the wallet says to keep the legacy passkey and why (§9). Was: **The old passkey after migration.** Keeping it keeps the residual of §4 on every network not updated; deleting it makes the address undeployable on any network not yet done. | Migrate every built-in network in the same session (§4); then keep the legacy passkey, never use it on the web (C4), and tell the person it is needed only to open the address on a network Vela has not yet updated. Revisit if a network is added. |
| O4 | **Decided (2026-12-15)**: the 6 built-in mainnets, plus testnets only where the wallet was used. Was: **Cost.** Updating undeployed built-in networks deploys the account on each (gas on up to six networks, relay fees). | Only networks where the account has funds or history are mandatory; the rest are offered, with the residual stated. |

## 9. Implementation (2026-12-15)

What was built against §1's table, and the decisions made while building it.

- **Core.** `pins::RP_ID = "signthis.getvela.app"`, `LEGACY_RP_ID = "getvela.app"`; a `create` request
  for `getvela.app` is refused at build. A stored account's `signing_domain` is the **current** set's
  rpId; `StoredFounding.rp_id` the **founding** set's (absent: the same; every record from before C1 reads
  as `getvela.app`). `AccountRecord.{rp_id, founding_rp_id}` are named by the shell from the stored
  account (`Account::annotate_record`, which also supplies the stored founding set when Ethereum's
  owners no longer derive it — verified by the address, never trusted). `build_key_change` refuses a key
  of another rpId (`mixed_rp_ids`; none on both sides = not judged, as spec 112's vectors) and gains
  `KeyChange::MigrateRpId { keys, threshold, rp_id }`: `createSigner` + one `swapOwner` for 1-of-1,
  otherwise §3's sequence (adds, every old owner removed, `changeThreshold`), refused unless every owner
  after is a new key. `plan_updates` names the rpId each network's signers answer to. Sign-in records
  the rpId of the key that signed (its assertion's rpIdHash); a fresh device that signs in with a new
  key whose founding keys are all gone reads the founding rpId as legacy (the one way Vela replaces
  every key of another rpId; a wrong reading fails safe — the extension finds no such passkey).
- **Routing (C4, SIGNTHIS-PROTOCOL-002 §4.1).** A web endpoint serves only the rpId that is its host
  name; `getvela.app` has none. `signing_route` / `ceremony_route_for` send a legacy key to the
  extension whatever the record says; an answer for `getvela.app` is accepted only from the extension's
  origin, by hand too. `web_relying_party_id` and `domain_of_origin` no longer fold
  `signthis.getvela.app`. Custom-domain wallets on a parent domain of their endpoint (`example.com` on
  `sign.example.com`) are now refused with the reason (002 §4.1).
- **Wallet.** Every SignThis request names its rpId. Legacy: the door checks the extension only
  (`extension_needed`), the sign-in card has a second quiet line for an older passkey (extension,
  `getvela.app`; the legacy registry path is the same machine). Settings → Keys: "Move to new passkeys"
  (founding set stored, one Ethereum change by the legacy keys in the extension, then every network,
  then "Keep your older passkey…"). The gas dummy carries the wallet's rpIdHash and SignThis's real
  origin. Copy (en, zh) in `settingsModals.keys.change.*`, `componentsUi.signing.signthis.*`.
- **VELA-ACCOUNT-001** (amended in place): `parameters.json` `webauthn.rpId` + `legacyRpIds`, the 002 H
  in both version lists; vectors `walkthroughNewRpId` and `rpIdMigration`, every legacy section byte
  for byte; the independent client checks both.
- **Forks** (`fork_signthis_rp_id.rs` `migrate_rp_id_through_the_core`, 2026-12-15): legacy 1-of-1 and
  2-of-3 migrated through the core's own `MigrateRpId`, signed by legacy keys from the extension's
  origin; new keys sign from the web; chain 137 updated by its legacy keys, then in step.
- **Not changed:** option B stays for legacy keys; N1b/N1c remain for them (§4, §5).
