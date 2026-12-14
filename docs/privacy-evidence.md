# Privacy evidence — Vela Wallet (web wallet and browser extension)

**Purpose.** The factual base behind the published privacy policy
(`app-web/getvela.app/src/routes/privacy/+page.svelte`): what each surface sends, to whom, and what
the servers keep. Every claim traces to a file that was read. It is not a store form: Vela is not
listed in any app store or extension store (spec 111, D8).

**Scope.** What Vela ships — the web wallet (`app-web/vela-wallet`) and the browser extension built
from it (distributed by Vela as a release download, loaded unpacked; spec 111 D8, D9) — plus the Rust core
(`rust/crates/vela-core`) and every server they contact by default. The `getvela.app` website is
noted where it shares infrastructure.

**History.** Moved here on 2026-12-06 from `docs/store-submission/privacy-evidence.md` (spec 111),
stripped of the iOS/Android store forms, of the three services spec 111 removed and (D9) of the
desktop app. The server-side
facts about the relay (§2) and the bug report (§3) were audited on 2026-09-23/27 against
`vela-relay` @ `a2f255f` and the site's bug-report route; re-read the line numbers before citing
them in anything legal.

**Operator / data controller** for every first-party service below: **Shelchin**, an individual developer.

---

## 0. The one-paragraph answer

Vela does hold some user data server-side, as a consequence of the product working normally: the
relay **logs the wallet address on every accepted transaction** and **stores the complete signed
UserOperation — sender, calldata, signature — for between one hour and 14 days** (§2). Nothing else
Vela runs stores a wallet address. Since spec 111 there is **no Vela index, chain-data or
exchange-rate service** in the path at all: a new wallet's public keys become public on **Ethereum**
when its own first transaction (the activation) lands, as part of the Safe's deployment; prices are
read from Chainlink feeds on Ethereum mainnet through the person's RPC nodes; networks and the few
built-in stablecoins ship in the build.

What is *not* collected: no private key, no seed phrase, no name, email, phone or government ID, no
advertising identifier, no crash reporter, no location, no cross-app tracking, and no usage
statistics: the web wallet and the extension send nothing about how they are used (spec 111 D10, §4).

---

## 1. Network destinations

### 1.1 Vela-operated

Defaults: `rust/crates/vela-core/src/service_defaults.rs` (one source, read by every surface).

| Host | Request carries | Persisted? |
|------|-----------------|------------|
| `vela-relay-cf.getvela.app` (relay: ERC-4337 bundler, gas quotes) | **wallet address, full UserOperation (calldata + signature), fee-quote requests naming the address**, and an `X-Rpc-Url` header naming the RPC endpoint the wallet uses for that network (including any provider API key in it) | **Yes — 1 h to 14 days; address logged on every submit** (§2) |
| `getvela.app/api/bug-report` | only when the person sends a report: typed text, the device lines the sheet shows, up to five re-encoded screenshots | Becomes a **public** GitHub issue; screenshots in R2 until deleted (§3) |
| `signthis.getvela.app`, or the SignThis endpoint the person added | the fetch of the pinned `sign.html` to check it, and the page itself; the signing request travels by `postMessage`, never to the host | No |
| `aaguid-explorer.awesometools.dev` (founder-operated, **not** on `getvela.app`) | an AAGUID — the **model** of the passkey provider or security key, shared by thousands of users — and only when the compiled catalog cannot name it | Claimed "stores nothing" (`passkey.rs`); **not verified from source** (§6) |

All Vela services run on Cloudflare, which processes the IP address.

**Removed by spec 111** (nothing is sent to them any more): `p256-index-v2.getvela.app` (key index and
registry writes), `ethereum-data.getvela.app` (chain documents, token lists, logos, ERC-7730
descriptors — descriptors are now compiled in, `clear_signing.rs` "No descriptor is fetched"),
`vela-currency.getvela.app` (exchange rates), `safe-genesis.getvela.app` (multisig).

**The wallet never calls Elume** (`elume.dev`, spec 111 D11). Explaining a request is SignThis's
business: SignThis may link out to Elume, and following that link is the person's own visit to
Elume, not a request of the wallet's. The wallet's former Elume client (its sign-in, the credential
it kept per account, the explanation it asked for before opening SignThis) is gone from the code,
and what an older build stored for it (`vela.elume.clients`, `vela.elume.installation`,
`vela.elume.site`) is deleted on start (`rust/crates/vela-core/src/storage_catalog.rs`
`RETIRED_KEYS`, `RETIRED_PREFIXES`; `app-web/vela-wallet/src/lib/services/retired-storage.ts`).

### 1.2 Third parties the surfaces contact directly

| Host | When | What it carries |
|------|------|-----------------|
| **Default chain RPC endpoints** (`BUILTIN_CHAINS`, `rust/crates/vela-core/src/app/network_admin.rs`) and the curated public tier (§1.3) | every balance read, simulation, `eth_call`; the Ethereum activation check (`eth_getCode`); address-first sign-in reads the Safe's owners and passkey configurations on Ethereum; prices read Chainlink feeds on Ethereum mainnet (`rust/crates/vela-core/src/app/price_feeds.rs`) | **wallet address + IP** |
| Gnosis Chain RPC | sign-in to a wallet created before spec 111, when Ethereum holds no Safe at the address: the registry **contract** is read, never written (spec 111, D6) | the public key being looked up + IP |
| `api.4byte.sourcify.dev`, `api.openchain.xyz`, `www.4byte.directory` | a transaction the wallet cannot otherwise decode (`app-web/vela-wallet/src/lib/services/selector-registry.ts`) | a 4-byte function selector + IP, **never** the address |
| The connected dApp's own origin | a signing sheet opens | the sheet loads `{origin}/apple-touch-icon.png`, then `{origin}/favicon.ico` (`app-web/vela-wallet/src/lib/signing/live.ts`), so **the dApp's server sees the IP when the person is asked to sign**. No favicon proxy. |
| Apple's or Google's hybrid tunnel servers | the person signs with a phone's passkey by scanning a QR code | the browser and OS run the standard end-to-end encrypted hybrid (caBLE) exchange; Vela's code is not part of it |
| Block explorers | the person opens "view on explorer" | nothing from the wallet: the URL is opened in the browser / OS browser |
| An RPC endpoint the person sets for a network (their own node, or a provider URL with their key in it) | from then on, for that network | same as any RPC: address + IP. (The separate keyed Alchemy/dRPC/Ankr tier was retired on 2026-10-29; such keys became per-network RPCs, `rpc_pool.rs` `RpcSource`.) |

### 1.3 The curated public RPC tier

The tier behind each default endpoint, host by host. This table is not written by hand: it is the
core's `PUBLIC_RPCS`, and `cargo test -p vela-core --test app_network_admin` fails when the two
differ (`the_privacy_evidence_names_exactly_the_public_rpc_hosts`). Regenerate after changing the
list: `VELA_WRITE_FIXTURES=1 cargo test -p vela-core --features crux --test app_network_admin`.

<!-- public-rpcs:begin -->
| Network | Hosts asked, in order |
|---|---|
| Ethereum (1) | `ethereum-rpc.publicnode.com`, `mainnet.gateway.tenderly.co` |
| BNB Chain (56) | `bsc-rpc.publicnode.com`, `bsc-dataseed1.bnbchain.org` |
| Polygon (137) | `polygon-bor-rpc.publicnode.com`, `polygon.gateway.tenderly.co` |
| Arbitrum (42161) | `arbitrum-one-rpc.publicnode.com`, `arbitrum.gateway.tenderly.co` |
| Optimism (10) | `optimism-rpc.publicnode.com`, `optimism.gateway.tenderly.co` |
| Base (8453) | `base-rpc.publicnode.com`, `base.gateway.tenderly.co` |
| Avalanche (43114) | `avalanche-c-chain-rpc.publicnode.com`, `avalanche.gateway.tenderly.co` |
| Gnosis (100) | `gnosis-rpc.publicnode.com`, `gnosis.gateway.tenderly.co` |
| X Layer (196) | `rpc.xlayer.tech`, `xlayer.drpc.org` |
| Celo (42220) | `celo-rpc.publicnode.com` |
| Ink (57073) | `rpc-qnd.inkonchain.com` |
<!-- public-rpcs:end -->

- **Hosts the wallet refuses to ask.** The core drops every endpoint on a host in
  `network_admin::DEAD_RPC_HOSTS` (today: `1rpc.io`) from each tier it fills itself before a request
  is made (`rust/crates/vela-core/src/app/rpc_pool.rs`, `without_dead_hosts`). `1rpc.io` receives
  nothing unless the person typed one of its URLs as their own endpoint.
- **All of them are replaceable.** Resolution order is the person's per-network override → built-in
  default → curated public tier → the public RPCs built into the core (`chain_rpcs.rs`, spec 111 B3;
  nothing about a network is fetched); `rpc_pool.rs` `RpcSource`. The relay endpoint is replaceable
  too, so a self-hoster can point the wallet entirely at their own infrastructure.

---

## 2. Relay / bundler — `vela-relay-cf.getvela.app` — STORES and LOGS the address

**What the wallet sends.**

- `GET /v1/account/{chainId}/{safeAddress}` — **the wallet address is in the URL path**.
- `vela_getInBandGasQuote` with `{"safeAddress": …}` — **before the person signs anything**, to quote
  a fee.
- `eth_estimateUserOperationGas` and `eth_sendUserOperation` with the full UserOperation: sender,
  `call_data` (recipients and amounts) and signature. Wire type `vela-relay:vela-relay-core/src/task.rs`.
- An `X-Rpc-Url` header naming the RPC endpoint in use for that network — **which contains the
  person's own provider API key if they added one**. The relay reads the network through it; it
  broadcasts only through its own endpoints.

**Server-side persistence.** No D1, no R2, no Analytics Engine (1 KV, 3 Durable Objects, 2 Queues).

- **RecordDO**, one per `{chainId}:{userOpHash}` — sender + calldata + signature verbatim, plus the
  on-chain receipt including ERC-20 `Transfer` logs. **TTL 3600 s**. Served unauthenticated to anyone
  who knows the hash.
- **LaneDO `delayed:{userOpHash}`** — the whole UserOperation, retained for
  **`max(attempt_ttl, 14 days)`**, on a normal path (fee-hold or future nonce).
- **LaneDO `intent`** — the signed `handleOps` transaction; deleted on the happy path, no sweep
  otherwise.
- **Dead-letter queue** — receives the whole payload and has no consumer, so messages sit until
  Cloudflare's default queue retention expires.
- KV holds only chain metadata, USD prices and gas prices — never an address.

**Logging.** One line emits a user address, on **every** accepted submission
(`vela-relay:vela-relay-cf/src/admission.rs`: `"UserOperation accepted … sender={sender_hex} user_operation_hash=…"`).
Everything else logs hashes, chain ids, lanes and the relay's own address; no calldata or signature
is logged. An upstream RPC error that echoes an address can carry it into `lastExecutorError`.

**IP handling.** Nothing in the relay reads the client IP; no rate limiting, no abuse store.

**Fee accounting.** In-band: the relay parses the person's own calldata for the transfer to the
settlement recipient. No per-address ledger; per-operation amounts live in the 1-hour record.

**Sponsorship.** None (spec 111, D4): the activation and every other operation is paid by the account.

**On-chain linkage.** The relay's own EOAs broadcast `handleOps`, publishing the sender. A sender is
routed to one of 10 lanes deterministically by the last 8 hex characters of its address, so an
observer can tell which lane a wallet uses.

**Third parties that receive the address and calldata via the relay:** Alchemy when `ALCHEMY_API_KEY`
is set, tried before the public fallbacks; the chain's public RPCs; any URL the client names in
`X-Rpc-Url`.

---

## 3. The bug reporter

**What a report carries** (one payload shape on the web wallet and the extension):

- `what` / `steps` — what the person typed. Not scrubbed: they wrote it and see it.
- `environment` — the preview lines the sheet shows before Send, built by the same function that
  fills the payload: app version + commit, platform, language, names of unreachable networks, recent
  failure summaries. Addresses → `[address]`, anything with a scheme → `[url]`, on the client **and
  again on the server** (`app-web/getvela.app/src/lib/server/bug-report.ts`, `redact`).
- `area` (a fixed label), `fingerprint` (a hash of the words + build; identifies nobody).
- `screenshots` — up to 5 JPEGs, each decoded, redrawn, scaled to ≤ 1920 px and **re-encoded on the
  device**, which drops EXIF/GPS (`app-web/vela-wallet/src/lib/services/screenshot-prep.ts`).

**Where it goes.** The site's Worker files a **public** issue in `atshelchin/vela-wallet` (or a +1
comment on an open issue with the same fingerprint). Screenshots are stored in Cloudflare R2 and
embedded in the issue; **no automatic deletion**. The client IP is used only by an isolate-local
in-memory rate limiter (5 per 10 minutes), never stored, logged or forwarded. If the POST fails, the
wallet opens a prefilled GitHub form and nothing is sent until the person submits it there.

---

## 4. Tracking — proof of absence

| Surface | Read | Finding |
|-------|------|---------|
| Web wallet / extension | `app-web/vela-wallet/package.json`, `src/` | No analytics SDK, no third-party script and no usage statistics of its own: the opt-in Rybbit sender was removed with its Settings switch (spec 111 D10), and the packaged extension is held to naming no analytics host (`app-web/vela-wallet/src/lib/extension/package.test.ts`). A choice stored by an older build (`vela.analytics`) is deleted on start (`rust/crates/vela-core/src/storage_catalog.rs` `RETIRED_KEYS`). |
| Rust core | `rust/Cargo.lock` | No telemetry crate. The core has no clock and no network; shells own all transport. |

In-app "metrics" are counters in memory that feed only the bug report's preview lines.

The **website** `getvela.app` loads Rybbit from `tj.appsdata.org` and Google Fonts; both are
disclosed in the published policy. That is the site, not the wallet.

---

## 5. On the device

- **Web wallet:** IndexedDB `vela`/`kv` and `localStorage` (`app-web/vela-wallet/src/lib/services/storage.ts`):
  accounts (public keys, addresses, names), history, settings, RPC provider keys, dApp connections.
- **Extension:** the same, plus `chrome.storage` (§6). Nothing in `chrome.storage` is sent to Vela.
- No private key or seed anywhere: the keys are passkeys held by the person's passkey provider or
  security key. Settings → **Device storage** clears history, custom tokens and networks, caches
  and dApp connections; the browser's own site-data setting deletes everything Vela stored there.

---

## 6. The extension's permissions, and why

`"incognito": "not_allowed"`; `"minimum_chrome_version": "122"`; no `default_popup`, `scripting`,
`webRequest`, `cookies`, `history` or `externally_connectable` (`app-web/vela-wallet/extension/manifest.json`).
The release package keeps the manifest's fixed `key`, so the extension id is the same on every
install (`app-web/vela-wallet/extension/README.md`).

- **`storage`** — connected sites and the address each may see, each site's network, the network list
  the wallet publishes for the service worker, a snapshot of the signed-in address, pending requests
  (`storage.session`), a short diagnostic log cleared when the browser closes, and for 24 hours the
  operation hashes given to sites. `storage.local` is closed to content scripts.
- **`tabs`** — finding the wallet's own tab (`chrome-extension://<id>/*`) so the toolbar button reuses
  it; on install, counting open pages to say whether they need a reload. URLs are compared in memory
  and never stored or sent.
- **`sidePanel`** — connection and signing requests open next to the page; a popup would close when
  the passkey prompt takes focus.
- **Host `https://getvela.app/*`** — Vela's passkeys belong to the relying party `getvela.app`; since
  Chrome 122 an extension page may use a WebAuthn RP ID only for a domain it holds host permission
  for. Also the bug report's POST.
- **Host `*://*/*` and content scripts on every page** — `inpage.js` adds the EIP-1193 / EIP-6963
  provider in every main frame so a dApp on any domain finds the wallet; `content.js` passes its
  requests to the worker and reads only the page's origin. The worker forwards an allowlist of
  signature-free reads to the person's RPC node or relay (any host; many send no CORS headers), and
  tells a site's tabs when its connection or network changes. No page DOM, text, forms or cookies
  are read.
- **No remote code.** Every script and the core's WebAssembly module are in the package; the CSP is
  `script-src 'self' 'wasm-unsafe-eval'; object-src 'self'`.

---

## 7. What could not be determined

1. **Cloudflare platform-level logging** for the relay (whether Workers Logs is on, and for how long it
   keeps the admission line with the wallet address) is an account setting, not a repository fact.
2. **Whether `ALCHEMY_API_KEY` is set** in the production relay — a secret-store fact. The published
   policy names Alchemy either way.
3. **`aaguid-explorer.awesometools.dev`'s storage** — no source checkout was available; it receives a
   product model identifier, not a user identifier.
