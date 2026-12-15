# 111 — Slim Vela: one wallet, Ethereum-anchored, no Vela data services

**Status:** owner-approved direction (2026-12-06). Branch `feat/slim-vela`, cut from `feat/vela-connect`.
Scope: all five surfaces (core, web + extension, desktop, iOS, Android).

## The ask (owner, 2026-12-06)

1. Remove multisig, and with it every dependency on the multisig service.
2. Remove the dependency on `ethereum-data`: the networks' information (dozens of them) is built in; the ERC-20
   list is only a few mainstream stablecoins.
3. Remove the dependency on `vela-currency`: prices come only from Chainlink's on-chain feeds.
4. Remove the address book (contacts).
5. Remove the built-in dApp browser (mobile and desktop).
6. Remove the dependency on `p256-index`: every wallet is first created on Ethereum by sending a transaction there;
   every other network reads the wallet's configuration from Ethereum.

## Owner decisions

| | Decision |
|---|---|
| D1 | Five surfaces together, not core + web first. |
| D2 | Wallets keep 1–7 founding passkeys. The Safe address derivation is **unchanged** (`compute_safe_address_multi`). |
| D3 | No registry contract for new wallets, on any chain. The Safe's own first transaction on Ethereum is the record: its owners and its WebAuthn signer configurations are the wallet's configuration. |
| D4 | The Ethereum activation is paid by the account itself (ETH on its Ethereum address), sent through the Vela relay as an ordinary bundler. Vela sponsors nothing. (2026-12-07: ETH **or a supported stablecoin** on its Ethereum address — USDC, USDT, DAI, PYUSD — the coin the fee machine picks, as for any send.) |
| D5 | Sign-in on a new device is **address first**: the person enters the wallet's address; the wallet reads that Safe's passkey public keys from Ethereum mainnet (all of them); the person picks a local passkey; one assertion that verifies against one of those keys is the match. |
| D6 | Wallets created before this change (recorded in the Gnosis registry) stay readable: when Ethereum holds no Safe at the address, the wallet reads the registry **contract** directly (no index service), read-only. Nothing new is ever written to the registry. |
| D7 | (2026-12-06, later) Languages: **English and Simplified Chinese only**. Every other locale goes (de, es-MX, fr, id, it, ja, ko, pt-BR, ru, tr, vi, zh-TW, zh-HK) on every surface, including the website. |
| D8 | (2026-12-06, later) **The iOS and Android apps go.** Vela ships as the web wallet, the desktop app and the browser extension. Everything that exists only for the phones goes with them: `app-ios/`, `app-android/`, the uniffi export crate and bindgen, the Kotlin/Swift harnesses, native build/parity scripts, CI/release jobs, app-link files, and core code no remaining surface reaches. Supersedes D1's "five surfaces" (now three). **Why (owner):** an app store must never be a precondition for a person to reach their assets — a value, not a cost decision. The same holds for what stays: the web wallet needs no store, the desktop app is downloaded directly, and the extension is **not listed on the Chrome Web Store** (owner, same day): it is distributed by Vela itself (release download, loaded unpacked) with clear install instructions. |
| D9 | (2026-12-06, later) **The desktop app goes too.** Vela is the **web wallet and the browser extension** (built from the same app), nothing else. `app-desktop/`, its packaging, updater feed, release/CI jobs and download pages go, with any core code only it reached. The web wallet is the store-free door everywhere; the extension is self-distributed (D8). |
| D10 | (2026-12-07) **No usage statistics.** The opt-in anonymous usage statistics go entirely: the Settings switch, the collection and sending code, any endpoint that received it, its storage, copy and docs. Vela collects nothing about use. |
| D11 | (2026-12-07) **The wallet never calls Elume.** Explaining a request is SignThis's business (it links out to Elume itself); the wallet's own Elume client goes: the explanation block in its signing sheet, the Elume sign-in and stored credential, the plan/points read, "Manage on Elume" / "Disconnect", the Service endpoints "Request explanations" row, and the core's `elume_link`. Stored Elume credentials are deleted on start. |
| D12 | (2026-12-14) **One repository recovers Vela.** SignThis, Elume and Vela Relay move into this repository (`services/signthis`, `services/elume`, `services/vela-relay`) with their full history; this repository becomes their only source of truth and the old repositories are archived. All MIT (MONDAY LABS LTD). Anyone who clones this one repository can build and deploy every piece needed to reach their assets. |
| D13 | (2026-12-14) **The copyright holder and operator is Shelchin, an individual developer, not MONDAY LABS LTD; the repository is `github.com/atshelchin/vela-wallet`** (moved from `mondaylabsltd/vela-wallet`; the transfer is done). Every LICENSE and NOTICE, the About page, SECURITY.md, the docs, the site's footer and its terms, privacy, delete and support pages name Shelchin; the operator on the legal pages is "Shelchin, an individual developer" and the only contact is the repository's issues (`https://github.com/atshelchin/vela-wallet/issues`), no email; security reports stay with SECURITY.md's private reporting, at the new repository's advisory URL. Every live `github.com/mondaylabsltd/vela-wallet` link (release feed, downloads, bug reports, advisories, CI, docs) points at the new repository. Kept: releases up to v0.9.12 were attested under the old name, so the docs say to verify those with `--repo mondaylabsltd/vela-wallet`; links to `mondaylabsltd/vela-relay` only where they name that old repository (the relay lives in `services/vela-relay`). Supersedes D12's "(MONDAY LABS LTD)". Specs are dated records and are not rewritten. |
| D14 | (2026-12-14) **Six built-in networks:** Ethereum (1), BNB Chain (56), Base (8453), Arbitrum One (42161), Polygon PoS (137), Arc (5042) — plus their public testnets for the testnet space. Every other network leaves the built-in list (a person can still add one by describing it). Gnosis (100) stays only as the read-only legacy-registry chain for sign-in (D6), never as a network the person sees. **Migration (never hide a person's assets silently; `app::retired_networks`, run once per device on start, record `vela.retiredNetworks`):** a retired network stays the person's — converted into a network they added, as Vela last described it (name, native coin, a curated public RPC where Vela had one else its old default, explorer, and the space Vela listed it in), with Vela's old stablecoin rows on it as tokens they added — when the device holds a balance above zero there (spam excluded), activity, a token they added there, an RPC or explorer of their own for it, their word that it is shown (`vela.shownNetworks`), or a network they had already added with that id (kept as they described it). Every other retired network is dropped: its per-network settings go and the shell drops the cached rows that name it. Settled once: a kept network the person deletes later stays deleted. A kept network is an ordinary added network (no price, editable, removable); the core's chain-keyed rules it still needs (Tempo's gas model, L2 data-fee adders, native-coin guards, logos by chain id) stay. Price feeds narrow to ETH, BNB, POL (MATIC / USD), USDC, USDT, DAI and the fiat feeds (BTC, AVAX and the xDAI/USDT0 aliases go). |
| D15 | (2026-12-14) **No Vela browser extension.** Vela is the web wallet. Signing is SignThis's: its web page, or SignThis's own Chrome extension (self-distributed), which signs for `getvela.app` without the domain (principle 4.5). The Vela extension, its build, packaging, update feed, "Connected sites" and every extension-only path go; B18's extension parts (Confirm in Vela, custom-domain RP ID in the extension) go with it. dApps connect through Vela Connect. |
| D16 | (2026-12-14, part 1) **Fixed interface specifications, tested on both sides, and recoverability defined.** (a) Vela Relay's JSON-RPC, SignThis's protocol and Elume's HTTP API get identifiers of their own, versioned and append-only like the account specification, under `docs/spec/`: **VELA-RELAY-API-001** (OpenRPC), **SIGNTHIS-PROTOCOL-001** (JSON Schemas of the request and the answer), **ELUME-API-001** (OpenAPI) — each a plain summary, the normative rules, the schema, worked examples with real values, security notes; the whitepaper's A.8 names them. (b) Conformance in CI on both sides: each service's implementation against its schema, and the wallet's and the independent client's requests against them. (c) **Recoverable** (whitepaper 5.7, normative): a wallet's configuration counts as recoverable only after it has sent a transaction on Ethereum mainnet. Appendix A A.6: every client MUST NOT submit a UserOperation carrying initCode on a chain other than 1 while the sender has no code on Ethereum. Vela Relay enforces it again as defence in depth (`-32040`; `-32041`, retryable, when chain 1 cannot be read — never an admission on a guess); the relay is a guard, not a trust premise (SECURITY-MODEL §6.16). See *Design — D16*. |
| D17 | (2026-12-15) **The wallet drops ClientMCP: no AI-agent channel of its own.** An AI agent uses Vela through the whitepaper's A.13 walkthrough (it builds the operation, the person signs on SignThis, the relay sends; D16), so the wallet's own channel goes: the outbound WebSocket to a ClientMCP bridge (clientmcp.dev or the person's own) and the MCP tools it exposed, the clientmcp.dev sign-in and the `/clientmcp` route, the AI agent group on Service endpoints, the agent's bar and approvals over every page, its opinion card on the signing sheet, and the core's agent-only code (the agent actor, its grants and allowed wallets, `configure_agent`, the actions only an agent asked for, the agent's reads and review, `agent_review`, `clientmcp_link`). The intents stay: they are how the wallet's own UI asks. The agent's stored settings are deleted on start. See *Design — D17*. |
| D18 | (2026-12-15) **The wallet files no reports: Send feedback goes, and so does getvela.app's `/api/bug-report`.** The report depended on a backend issue service (a Worker holding a GitHub token, screenshots in R2), and the wallet depends on no such service. Gone: Settings' Send feedback (phone row and sheet, desktop nav entry and panel), the relay stops' "Report this", the RPC fix's "Still not working? Report it" link, the report's device details and failure counters, the report endpoint in the core's service defaults, and on getvela.app the endpoint, its screenshot route, its token and its R2 binding. Each screen keeps its own explanation of what happened. The way to reach the maintainers is GitHub issues (D13): About links it plainly, with nothing prefilled and nothing sent. See *Design — D18*. |

## Decisions taken by best practice (and why)

| | Decision | Why |
|---|---|---|
| B1 | **Multisig goes entirely**: vaults with outside owners, proposals, the genesis service and mailbox, outside-owner signing (spec 110's outside keys), the multisig signing pages and their tests. A wallet's own 1–7 passkeys are not multisig and stay. | One wallet kind is one set of rules to get right. |
| B2 | **PeerConnect stays only if a non-multisig feature uses it** (WalletPair, dApp connection by QR). Anything only multisig used goes. | Remove the dependency, not the dApp connection. |
| B3 | **Networks**: `BUILTIN_CHAINS` stays the one list. Chain metadata and logos ship in the build (`assets/`); nothing about a network is fetched. A network a dApp or a person adds is described by what they gave (EIP-3085 parameters, or typed), never by a lookup. | A wallet that cannot draw its own network list without our server depends on it. |
| B4 | **Tokens**: the built-in table is USDC, USDT (USDT0 where that is Tether's deployment) and DAI on the chains where the issuer deployed them; each address is checked against the issuer's documentation and on chain (`symbol()`, `decimals()`) by the generator. Tokens a person adds by address stay. | Fewer, verified entries; a wrong stablecoin address is a loss of funds. |
| B5 | **Prices**: Chainlink `AggregatorV3` feeds on **Ethereum mainnet** only: token/USD for every built-in native coin and stablecoin that has a feed, fiat/USD for the display currencies that have one. A feed whose answer is older than its heartbeat (plus margin), zero or negative is "price unavailable", never a stale number. The display currencies are exactly the fiat feeds there are. | One chain, one RPC, verifiable by anyone; an honest "unavailable" beats a wrong value. |
| B6 | **Address book goes**: the screens, the core machine, import/export, the identity-waterfall step that named a contact. Recipient naming keeps ENS and the wallet's own accounts. | Asked. |
| B7 | **dApp browser goes** on iOS, Android and desktop: tabs, history, explore list, in-app provider. The extension's provider, WalletPair and Vela Connect stay: they are dApp connections, not a browser. | Asked; the connections are how dApps reach the wallet without a browser inside it. |
| B8 | **Activation gate**: until the Safe has code on Ethereum, the wallet can send only the Ethereum activation, and its address is offered for receiving on Ethereum only (B14). Every other send, on every network, is refused by the core with the reason and the way forward ("activate on Ethereum first"). | D3/D4: the other networks read their configuration from Ethereum, so it must be there first. |
| B9 | **The activation transaction is the account's first UserOp on chain 1, whatever it does** (a send the person makes, or an explicit "activate" that calls nothing). Its `initCode` already runs `setup`, which configures key 0 on the shared signer and deploys a `SafeWebAuthnSignerProxy` for every other founding key (`safe::encode_setup_data`, unchanged), so after it lands every key's `(x, y)` is readable on Ethereum: `getOwners()`, then `SafeWebAuthnSharedSigner.getConfiguration(safe)` (selector `0xc44b11f7`) and each proxy's `getConfiguration()` (`0x6bd50cef`), both verified present in the deployed bytecode on 2026-12-06. Its fee is quoted and shown like any other send. | No new contract, no registry: the Safe's own deployment is the record. |
| B10 | **Another network** builds its `initCode` from the key set read from Ethereum (owners → shared signer `getConfiguration(safe)` for key 0, each proxy's `getConfiguration()` for the rest) and checks the derived address equals the wallet's before it sends. | The configuration is Ethereum's word; a mismatch is refused, never guessed. |
| B11 | **Sign-in reads are verified, not trusted**: the derived address of the key set read from Ethereum must equal the address entered; the assertion must verify against one of those keys. Either failing is a refusal with the reason. | The address is the person's claim; Ethereum and the passkey are the proof. |

| B12 | **Language fallback (D7)**: a device or browser in any Chinese variant (`zh-*`, including Traditional `zh-Hant`/`zh-TW`/`zh-HK`) gets Simplified Chinese; every other language gets English. A stored choice of a removed language is cleared and falls back the same way. | Simplified Chinese is far more readable than English for a Traditional reader; English is the authoritative copy for everyone else. |

| B13 | **Sign-in screen, one shape on every surface (D5)**: two doors. **Sign in** (passkey) opens a wallet already on this device, unchanged. **Add a wallet** asks for the address *first*, reads Ethereum (`reading_chain`), then asks for the passkey — the owner's flow. A passkey used at **Sign in** that matches no wallet here falls into the same path (`needs_address`), reusing its signature — after the legacy registry by key (B15). | The owner's flow is the explicit door; the fallback avoids a dead end without a second prompt. |
| B15 | **A wallet made before spec 111 needs no address at Sign in** (2026-12-07): a passkey that matches no wallet here is first looked up by its key in the Gnosis registry contract (D6, read-only, `registry_chain::legacy_by_key_step`, `Walk::ByKey`), as such a wallet was always found. A unit counts only if a member is a recovered candidate and its members derive the address its metadata names; that derivation is then read on Ethereum like any entered address (code → its key set decides; none → the recorded wallet is saved). **Several** wallets of the key: a picker lists each by its recorded name and short address, and the person picks (`LoginView.choosing_wallet`, `WalletChosen`) — no address typed ("This passkey belongs to several wallets" / "Choose the wallet to add."). **None**: the address question, then Ethereum (key set / one-key / B14's collection — the registry is not asked again by address for the same signature). **Unanswered**: "Can't read the blockchain" with Try again and "Enter the address instead" (`ChainUnreachable.address_instead`, `PromptAlternative`). While the registry is read the line says "Reading the wallet setup…" (`reading_registry`), never "from Ethereum". | A regression fix: before spec 111 a legacy wallet never needed its address on a new device; asking for one, and the false "verification cancelled" under it, broke that. The registry's metadata is never believed alone: only derived addresses are shown or read. |

| B14 | **Before activation, honest and Ethereum-only** (2026-12-07). **Terminology (owner): user-facing copy never says "activate / 激活"; the term is "Save to Ethereum / 保存到以太坊"** — what happens is that the Safe's account setup is stored on Ethereum mainnet, where other networks and devices find it. The code keeps `activation`. (1) Every place a not-yet-saved wallet is described says it plainly, in the owner's words: the wallet's **address setup** (the public-key configuration its address is computed from) is stored only in this browser; its **first transaction on Ethereum mainnet** saves the setup to Ethereum, after which it can be found from any device and network; if this browser's data is cleared before then, the wallet may not be recoverable. The home card is a title ("Save this wallet to Ethereum"), that ONE body for every wallet, and "This browser may clear its data on its own." only when `persist()` was refused — **no address and no amounts** (an address beside "send money here" reads like a scam); its **Save to Ethereum** button appears only once some coin on Ethereum the relay takes the fee in (ETH, USDC, USDT, DAI, PYUSD) already covers the activation's live quote (re-priced every block at the person's speed; the balance is the relay's, as the send weighs it) and opens the ordinary send, where the fee is shown at confirm like any send's. The note under "Wallet created" is the same body; the gate's way forward is "Send this wallet's first transaction on Ethereum mainnet to save it."; no "you can receive anywhere", no "send only what's needed / receive the rest later" advice. (2) **Receive** for a wallet not known to be saved offers **Ethereum only** ("Until this wallet is saved to Ethereum, receive on Ethereum only."), no amounts; every other network shows "Opens once saved to Ethereum" with no copy and no code (the address can't be hidden: it is the same everywhere). `Unknown` is treated as not saved there and says so ("Can't confirm this wallet is saved to Ethereum"). The header's copy and the identicon viewer's Copy open Receive instead. Mainnet space only (the testnet space lists no Ethereum, and its coins carry no value). Active wallets: unchanged. The rule and the words' keys are the core's (`activation::pre_activation`, wasm `preActivation`). (3) **Durable storage**: on creating or signing in, the web asks `navigator.storage.persist()`; the wallet page asks again while a wallet is not active. Refused or unavailable: "This browser may clear its data on its own." on the card, under "Wallet created" and on Receive. Never blocks. The extension needs nothing more: its pages share the extension origin's storage, which clearing browsing data does not touch (only uninstalling does); eviction under heavy pressure is rare and `persist()` protects against it. (4) **A not-yet-active multi-passkey wallet from its passkeys, no service**: where the sign-in used to refuse (`multi_key_not_active`), it collects the wallet's passkeys one by one (`LoginView.collecting_keys`, `AddWalletKey`, `StopCollecting`) and, after each, searches exactly — every subset of the passkeys used that contains the new one, × one recovered candidate per passkey (≤ 2), × which key is key 0 — against `compute_safe_address_multi` (`safe_config::recover_founding_keys`); a match saves the wallet with every key (not active). At most 7 passkeys; the person may stop at any time; Stop or 7 with no match refuses: "The passkeys you used don't make this address together…". The user handle's uuid is minted per **key** (`encodeUserHandle` on every registration), so it can't tell wallets apart: the passkeys' names are shown instead, and a passkey of another wallet never joins a match. This is a last resort; the copy does not lean on it. | **Why (owner):** the card said the wallet "can receive on any network before activation" — misleading: if money arrives before activation and this browser's data is then deleted, the wallet is very hard or impossible to get back, especially one made of several passkeys. Before activation the only record of a multi-key wallet's key set is this browser's storage (and its name in the passkeys' `user.id`); address-first sign-in needs Ethereum's record; and web storage is volatile (Safari's ITP wipes script-writable storage after 7 days without interaction; people clear site data). The search is sound because the address fixes the full set: key 0 is the derivation's only freedom (the rest are sorted by it), a wrong candidate or a stranger's key derives another address, and a collision is infeasible; it is bounded (Σₖ C(7,k)·2ᵏ·k = 5,103 derivations at the worst, ~0.1 s). |

| B16 | **Service endpoints manage every outside service** (owner, 2026-12-07). Settings → Service endpoints holds the Vela relay (and held, until D17, the AI agent group — the agent's bridge, its separate Settings row and desktop nav entry went with B16, the group itself with D17); a link that opens "agent" lands on the Service endpoints summary. The endpoints row's subtitle names what is there ("Relay and signing" / "交易中继和签名"). Network RPCs stay on Networks. Signing (SignThis endpoints, where each account confirms) and Elume joined it in **B18**. | Every server the wallet talks to, configurable in one place, like RPC nodes and the relay. |

| B17 | **No Transaction speed setting; the confirm remembers the pick** (owner, 2026-12-07). The Settings row (phone sheet, desktop page) goes with its copy (`settings.feeSpeed.*`, `settings.advanced.feeSpeed*`). A speed the person picks at confirm — on a send or a dApp's transaction — is written to the one stored speed, the same key as before (`vela.feeTier`, so a choice made in the old row carries over), and every later quote and confirm (sends, dApp transactions, the save-to-Ethereum card's quote) starts from it; nothing stored is still the factory `standard`. A free upgrade the speed machine takes (Fast costs no more) is not a pick and is never remembered. The picker's line says so: "Your next transactions start at this speed too." / "之后的交易也会从这个速度开始。". The agent's `set_preference fee_speed` **stays**: it writes the same preference the confirm does, so retiring it would refuse a real setting; it no longer opens a Settings page (`intents::shows` → none) and `fee-speed` leaves `SETTINGS_PAGES`. | One place to choose a speed — where its price is shown — instead of a default hidden two screens away from the fee it changes; a choice that sticks is what people expect of a picker they used. |

| B18 | **Where a signature is confirmed** (owner, 2026-12-07). See *Design — B18* below: the web wallet confirms only in SignThis; several SignThis endpoints, Vela's own always there, each verified by its hash before every signature; Vela's Chrome extension chooses per account (its built-in confirm or SignThis) and may create a wallet under a domain of the person's own; the trusted page `sign.getvela.app` is retired from the repository; Elume and Signing move onto Service endpoints, which becomes a calm summary with a page per service. Settings' **Security** section goes ("Refuse blind signing"), and so do **Erase this device**, the sign-out sheet's first line, the Safe{Wallet} line and a lone key's subtitle. | The web wallet's code is served fresh on every load, so it is never where a person confirms; SignThis is independent and checked before every signature. A service is never a trust premise: any endpoint, Vela's own included, is opened only if it is a pinned release. |

## Removed services

| Service | Was used for | After |
|---|---|---|
| `safe-genesis.getvela.app` (genesis + mailbox) | multisig | gone |
| `ethereum-data.getvela.app` | chain documents, token lists, logos | gone; built in |
| `vela-currency.getvela.app` | fiat rates | gone; Chainlink on Ethereum |
| `p256-index-v2.getvela.app` | key → wallet lookup, registry writes | gone; address-first sign-in, Ethereum record |
| Rybbit site `51bb55d72d55` at `tj.appsdata.org` (third-party ingestion, not ours) | the wallet's opt-in usage statistics | gone (D10); the website's own Rybbit site `d9a1055d13df` stays |

| `sign.getvela.app` (the trusted signing page, spec 102) | where an account reviewed and signed | retired from the repository (B18); SignThis (`signthis.getvela.app`, or the person's own deployment) |
| `clientmcp.dev` (a third party's ClientMCP bridge and its sign-in) | the in-wallet AI agent (specs 103, 106–108) | gone (D17); an agent follows the whitepaper's A.13 |
| `getvela.app/api/bug-report` (and `/api/bug-report/attachments/*`, screenshots in R2 `vela-downloads`) | Send feedback and the relay stops' "Report this": a GitHub issue filed with a server-held token | gone (D18); GitHub issues, linked plainly from About |

Kept: the Vela relay (bundler, gas quotes), SignThis (`signthis.getvela.app`, an independent project the wallet pins by hash), PeerConnect where B2 keeps it. (The bug report was kept here until D18.)

## Order of work

Each step lands on every surface before the next, and leaves every surface building:

1. Multisig (largest deletion; simplifies the rest).
2. Contacts.
3. dApp browser.
4. Built-in networks and stablecoins (ethereum-data).
5. Chainlink prices (vela-currency).
6. Ethereum-first accounts (p256-index): activation, gate, address-first sign-in, Gnosis read-only fallback.
7. Languages (D7): en + zh only.
8. Phones (D8): remove iOS and Android and everything only they used.
9. Desktop (D9): remove app-desktop and everything only it used; core keeps only what the wasm (web + extension) and the agent reach.

## Appendix A — Chainlink feeds on Ethereum mainnet (verified 2026-12-06)

Each address was checked on chain: `description()` returns the pair named, and `latestRoundData()` answered with an
`updatedAt` from that day. **Read `decimals()` per feed** — PHP / USD has 18, the rest 8.

| Asset | Feed (`description()`) | Address |
|---|---|---|
| ETH | ETH / USD | `0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419` |
| BTC | BTC / USD | `0xF4030086522a5bEEa4988F8cA5B36dbC97BeE88c` |
| BNB | BNB / USD | `0x14e613AC84a31f709eadbdF89C6CC390fDc9540A` |
| POL | MATIC / USD | `0x7bAC85A8a13A4BcD8abb3eB7d6b4d632c5a57676` |
| AVAX | AVAX / USD | `0xFF3EEb22B5E3dE6e705b44749C2559d704923FD7` |
| USDC | USDC / USD | `0x8fFfFfd4AfB6115b954Bd326cbe7B4BA576818f6` |
| USDT, USDT0 | USDT / USD | `0x3E7d1eAB13ad0104d2750B8863b489D65364e32D` |
| DAI, xDAI | DAI / USD | `0xAed0c38402a5d19df6E4c03F4E2DceD6e29c1ee9` |
| EUR | EUR / USD | `0xb49f677943BC038e9857d61E7d053CaA2C1734C1` |
| GBP | GBP / USD | `0x5c0Ab2d9b5a7ed9f470386e82BB36A3613cDd4b5` |
| JPY | JPY / USD | `0xBcE206caE7f0ec07b545EddE332A47C2F75bbeb3` |
| CNY | CNY / USD | `0xeF8A4aF35cd47424672E3C590aBD37FBB7A7759a` |
| AUD | AUD / USD | `0x77F9710E7d0A19669A13c055F62cd80d313dF022` |
| CHF | CHF / USD | `0x449d117117838fFA61263B61dA6301AA2a88B13A` |
| CAD | CAD / USD | `0xa34317DB73e77d453b1B8d04550c44D10e981C8e` |
| KRW | KRW / USD | `0x01435677FB11763550905594A16B645847C1d0F3` |
| SGD | SGD / USD | `0xe25277fF4bbF9081C75Ab0EB13B4A13a721f3E13` |
| BRL | BRL / USD | `0x3126E7F38D5f60f4E2B6ec3511C7bdbD79317Df1` |
| MXN | MXN / USD | `0xdb4881Ab0ad6b8423f76dd8C9d65542749a1dB77` |
| PHP | PHP / USD (18 decimals) | `0x3C7dB4D25deAb7c89660512C5494Dc9A3FC40f78` |
| NZD | NZD / USD | `0x3977CFc9e4f29C184D4675f4EB8e0013236e5f3e` |
| TRY | TRY / USD | `0xB09fC5fD3f11Cf9eb5E1C5Dba43114e3C9f477b5` |
| IDR | IDR / USD | `0x91b99C9b75aF469a71eE1AB528e8da994A5D7030` |
| ARS | ARS / USD | `0xE41cD2DcC63EB63A9D9e62f2a3D9b49e6d0C0A1d` |

Display currencies = USD + the 16 fiat rows above. Native coins **without** a live Ethereum feed (MON, OKB, MNT, CELO,
KAIA, PLUME, XRP, Tempo's USD) are "price unavailable": OKB, CELO and XRP feeds there are deprecated (calls revert), the
others never existed. Found on the way: the web's BNB feed `0x14e613AC691a42F21B17a6Dc7232f070FF175d25` has no code
on Ethereum, so the web never priced BNB; the four shells each carried their own feed table — after this step there is
one, in the core.

## Appendix B — built-in stablecoins and logos

- Tokens: the rows of today's generated `token_registry/table.rs` whose symbol is USDC, USDT, USDT0 or DAI (already
  issuer-listed by the chain data and `decimals()`-verified on chain at generation). Bridged variants (USDC.e) and
  everything else are dropped. The generator stops reading `ethereum-data`; its source becomes a checked-in list,
  re-verified on chain by `--check`.
- Logos: `assets/logos/chains/eip155-<id>.png` (the 17 chains the service had a logo for) and
  `assets/logos/tokens/{USDC,USDT,DAI}.png`. The core names a logo by that asset path; each shell resolves it from its
  own bundle. A network or token without one is drawn with its glyph, as today.

## Design — step 6, Ethereum-first accounts

### Creating
Keys 1–7 are minted exactly as today and the address is derived exactly as today. The registry publish goes: no
group key, no member proofs, no `PendingPublish`, no landing watch, no Syncing / SyncFailed states. The account is
saved the moment the key set is frozen, then Created. The checklist's first row changes meaning: the public keys are
written to **Ethereum** when the wallet is activated (public, permanent); the name lives only in the passkeys
(`user.id` = `name\0uuid`, as today — the uuid is minted per key, not per wallet) and on the devices. Until
the activation the wallet's address setup is stored only in this browser: "Wallet created" says so (B14), and
the web asks the browser to keep this site's data (`navigator.storage.persist()`).

### Activation state
`activation(address)` is the core's fact (`activation::activation_from_answers`, wasm `activationFromAnswers`),
from `eth_getCode(address)` on chain 1 asked of two **independent** endpoints through the RPC pool (two providers
from the chain's built-in set and/or the person's own node, told apart by registrable domain — the same host, or one
provider under two names, counts once). Services are never a trust premise, so `Active` is never one node's word:
- `Active`: code from two independent providers; or the wallet's **own** deploying UserOp on chain 1, read through
  the wallet's own RPC pool (never the relay; whitepaper A.6 = A.13.9): the EntryPoint's `UserOperationEvent` for
  the userOpHash it submitted with success = 1 and `AccountDeployed` for that hash and the wallet, in one
  transaction (`eth_getTransactionReceipt` from the pool), and `eth_getCode` from the pool hashing to the SafeProxy's
  runtime code — no second node needed (`activation::deployment_proves_active`); or, with "Only use my node", the
  person's node alone (their choice, as for every corroborated read). The relay's receipt is never proof: it may
  only name the transaction to read (2026-12-14).
- `NotActive`: no code, from one answer or more (fail-safe: it is never cached and only refuses). With the
  wallet's own Save behind it — the pool showed its transaction failed or holding another operation, or showed none
  within ten minutes — `deployment_lapsed`: the card offers Save again with "The last save wasn't confirmed on
  Ethereum."
- `Unknown`: code from one provider with no second answer (unreachable, error, garbage); code from one provider
  against no code from another (logged, never a silent pick); the own operation's events without the SafeProxy's
  code; no RPC answered; the wallet's own Save on its way (`deployment_pending`, 2026-12-14): submitted less than ten
  minutes ago by the wallet's clock and its transaction not yet on the pool — never `NotActive`, so the card shows
  "Confirming on Ethereum…" in place of Save and reads again once a block; the window runs from the wallet's own
  submit, so a relay that lies holds it back ten minutes at most.

`Active` is permanent and cached on the account record; the other two are re-read, never cached. `Unknown` never
counts as `Active`.

While the wallet is not `Active` (`NotActive` or `Unknown`), Receive offers Ethereum only and every place says
what clearing this browser would cost (B14, `activation::pre_activation`). Receive titles an `Unknown` as the gate
does: "Can't confirm this wallet is saved to Ethereum" — or, on basis `deployment_pending` (2026-12-15), "This
wallet's save to Ethereum is still confirming" (`activation.gate.deploymentPendingReason`); Ethereum only either way.

### The gate (B8)
Every path that submits a UserOp — Send, dApp `eth_sendTransaction` / `wallet_sendCalls` (extension, WalletPair,
Vela Connect), the agent — asks the core first. On chain 1 everything is allowed (the first UserOp is the
activation). On any other chain: `Active` → allowed; `NotActive` → refused, "Activate this wallet on Ethereum first",
with the way there (receive ETH on Ethereum, then Activate); `Unknown` → refused, "Can't confirm the wallet is active
on Ethereum", retry — or, when the reading's basis is `deployment_pending` (the wallet's own Save on its way,
2026-12-15), "This wallet's save to Ethereum is still confirming" / "Try again once it's confirmed on Ethereum.",
retry (`GateRefusal::DeploymentPending`; the machines take the basis with the read). Message signatures (EIP-1271 / ERC-6492) are not transactions and are not gated. A dApp gets
EIP-1193 error 4100-style refusal with that reason (`activation_pending` for a Save still confirming), never a
silent drop.

### Activate
Home shows, while `NotActive`, one card (B14, "Save this wallet to Ethereum"): the title, one body, the storage line
when the browser refused to keep this site's data, and **Save to Ethereum** only once some coin's balance covers
the activation's live quote in it (`activate_card(activation, address, feeView)`'s `enabled`: ETH or a supported
stablecoin, the quote asked as the send asks it — `autoFeeToken`, the person's speed — and followed as it is priced
again). No address and no amounts on the card (owner, 2026-12-07). Activate sends a zero-value UserOp to the account itself on chain 1 through
the ordinary send path: quoted, previewed, signed with the passkey, submitted to the Vela relay as a bundler, its fee
paid from the account's own balance in ETH or a supported stablecoin (the fee machine's pick). Nothing is sponsored (D4): any sponsor/paymaster use for an undeployed account
goes. Any other first send on Ethereum activates just the same.

### Signing in on a new device (D5, D6, B11)
```
Sign in, passkey matches no wallet here (B15) ─► Gnosis registry BY KEY:
   ├─ one wallet ─► its derived address ─► read Ethereum (below; no code ─► the recorded wallet ─► save)
   ├─ several ─► pick one (name + short address) ─► read Ethereum for it (as above)
   ├─ none ─► enter address ─► read Ethereum (below; the registry is not asked again by address)
   └─ unanswered ─► "can't read the blockchain": Try again │ Enter the address instead

enter address ─► read Ethereum ─┬─ code ─► getOwners ─► configs ─► keys K, derive(K) == address? ─► assert once
                                │                                   └─ no: refuse ("keys changed outside Vela")   │
                                │                                       verifies against a key in K? ─► save ─► enter
                                │                                                       └─ no: "this passkey isn't one of the wallet's keys"
                                └─ no code ─► assert once ─► recover candidates P
                                              ├─ derive([P]) == address ─► single-key wallet, not active yet ─► save
                                              ├─ Gnosis registry CONTRACT: a unit of P whose metadata names address,
                                              │  derive(members) == address ─► legacy wallet ─► save (read-only use of the registry)
                                              └─ neither ─► collect the wallet's passkeys (B14): after each, search
                                                 subsets × candidates × key 0 for derive == address ─► save (not active)
                                                 Stop / 7 used, no match ─► refuse: "the passkeys you used don't make
                                                 this address together"
```
Key order for `derive`: the shared signer's key first, then the proxies' keys in canonical order
(`compute_safe_address_multi`). Reads: `getOwners()`; for the owner `WEBAUTHN_SIGNER`,
`getConfiguration(address)`; for every other owner, its own `getConfiguration()`. An owner that is neither (a plain
address, a different signer) → refuse with the reason. The wallet's name comes from the asserting passkey's
`user.id`; other keys are named "Key 2" … as on any device that did not mint them. The local sign-in that finds an
account already saved on this device is unchanged.

**As built (2026-12-06):** the no-code branch asks for **one** assertion, not two. A P-256 signature recovers at
most two candidate keys; the entered address pins the one whose `derive([P])` (or Gnosis unit) equals it, so the
proof is the same with one prompt fewer. Each newly minted key is still verified once right after creation (the
core checks the signature recovers that key under the same credential id), so a provider that reports success but
stored nothing is caught. Signing out warns when the device holds a multi-key wallet not known to be active.

**B14 (2026-12-07):** the no-code branch no longer ends at the refusal: with every one of a not-yet-active
wallet's passkeys, the person can add it here (the key collection above). The refusal now says what stopping
means. The sign-out and erase warnings no longer say no device can add it (2026-12-07): "Until it is, another
device may not be able to add it".

### Removed with it
`PASSKEY_INDEX_URL` and its endpoint field / agent intent field; `registry_proof`, `registry_metadata` (writing),
`registry_backup`, `registry_lookup` (the registered-name step of the identity waterfall), `registry_resolve`'s index
layer. Kept: `registry_chain`'s contract reads, Gnosis only, for D6.


## Design — B18, where a signature is confirmed (owner, 2026-12-07)

### Per surface
- **Web wallet**: every transaction and message is confirmed in SignThis — never a "Sign in Vela" sheet, never a
  trusted page. The core decides (`signing_venue::signing_route`, surface `web`): the account's SignThis endpoint, or
  the SignThis extension a `getvela.app` account chose (spec 110 D13). A development host whose passkeys are not
  `getvela.app`'s (localhost, a preview) still signs in the wallet for its own passkeys, and the parallel space keeps
  its fixture keys; a developer pins the rpId to `getvela.app` (`__VELA_WEBAUTHN_PROXY_RPID__`, `VITE_VELA_RPID`) to
  take the released route.
- **Vela's Chrome extension** — removed by **D15** (2026-12-14). It had, per account, **Confirm in** Vela (its own
  confirm screen) or SignThis, and could make a wallet under **a domain of the person's own**. Both went with it:
  the core has no surface but the web (`signing_venue::Here` names only the shell's rpId and the endpoints), no
  own-confirm answer check, no `own_rp_id` in the create and sign-in machines; a stored `in_vela` reads as SignThis
  and can no longer be chosen. A wallet already made under its own domain signs through a SignThis deployment on that
  domain.

### SignThis endpoints (`signthis::endpoints`)
- A list (at most 8 added) and a default; Vela's own, `https://signthis.getvela.app`, is always first and cannot be
  removed; https only.
- **An endpoint serves an account only if the account's rpId is its host or a suffix of it** (WebAuthn's rule). The
  account uses the default when it can, else the first that can; none → refused before anything opens
  (`settings.signthis.noEndpoint`: add a SignThis deployed on that domain).
- **Every endpoint is verified, Vela's own too**, before every signature: the wallet fetches
  `<origin>/b/<H>/sign.html` for each pinned release `H` (`signthis::pins::WEB_VERSIONS`, the launch version first; no
  cache, no credentials, no redirects), hashes the first body that answers, and the core opens it only if the SHA-256
  is the `H` its address names (`endpoints::admit`). A modified deployment is refused with the reason
  (`componentsUi.signing.signthis.notAccepted`) and never opened.
- **An answer is accepted only** if `clientDataJSON.origin` is that endpoint's origin, `signer.version` is pinned,
  `signer.rpId` is the request's rpId, and the authenticator data hashes that rpId (`signthis::answer`). The extension
  channel keeps its own rules (the SignThis extension's id and versions).

### Settings → Service endpoints (progressive disclosure)
- Top page: title, "Each can be your own deployment." / "都可以换成你自己部署的服务。", one row per service, nothing
  expanded and no inputs: Relay (host · latency), Signing ("SignThis · host", or "Confirm in Vela" in the extension;
  a warning dot only when the current wallet has no SignThis that can sign for it and is verified; the extension's
  "Confirm in Vela" went with D15), Request
  explanations (Elume host · plan, or Not connected). Footer: Reset all · Self-hosting guide.
  `?service=<relay|signing|elume>` opens a page. (The AI agent row went with D17; `?service=agent`, like `elume`
  since D11, opens the summary.)
- Each row opens its page (a pushed screen on the phone, a sub-panel with a way back on the desktop): Relay (address,
  latency, Change, Reset only for an address of the person's own, ⓘ); Signing (one line, the SignThis extension
  switch for a `getvela.app` wallet when SignThis's extension is here, the endpoint list — domain, Official / Default, a Verified mark; a row opens to its version, whether it can sign for
  this wallet, Make default / Remove — and Add SignThis); Request explanations (the Elume account, then the address
  under "Use your own deployment").
- **Reset all** returns the relay, the SignThis list and Elume to Vela's own.

### Migration (stored shapes, read by the core)
| Stored | Becomes |
|---|---|
| venue `page`, domain `getvela.app` | SignThis (web channel), Vela's own endpoint |
| venue `page`, a domain of the person's own | SignThis (web channel), account kept; signs once a SignThis on that domain is added (else the named refusal) |
| venue `in_vela` | treated as SignThis (not rewritten); since D15 it can no longer be chosen |
| venue `signthis { web }` | unchanged |
| venue `signthis { extension }` | kept for a `getvela.app` account; a custom-domain account → SignThis (web) |
| pre-102 records (no venue) | as before: `getvela.app`, SignThis (web) |
| `vela.recoveryMode`, `vela.signingPages`, `vela.trustedSignerUrl` | removed on start (`prefs::migrations`) |
| `vela.refuseBlindSigning` | removed on start (`storage_catalog::RETIRED_KEYS`) |

### Recovery mode (spec 110) — replaced, not kept
Recovery mode existed for one case: Vela's SignThis unreachable or refused, the web wallet falling back to an
in-wallet sheet. B18 removes that sheet on the web by rule, so the fallback would contradict it. What B18 gives
instead: several endpoints (the person adds their own deployment, verified like Vela's), and SignThis's own
extension (D15: Vela's built-in confirm is gone). A SignThis outage is therefore recovered by another endpoint or
SignThis's extension — never by the fresh-served page confirming.

### Security section, Erase this device, copy (owner, 2026-12-07)
- **Security** goes from Settings (phone, desktop, nav). "Refuse blind signing" goes with it; its default (off) is the
  only behaviour — every "… anyway" is held, danger-styled and says why, and stays the person's. The core's
  `ConfirmBlock::BlindRefused` had no other trigger and goes, with `ApproveReview.refuse_blind`. No agent intent set
  it.
- **Erase this device** goes (row, sheet, the web's wipe, the core's erase rule); Settings → Device storage stays as
  it was. The agent's `erase_device` was a retired action, refused by name with the way forward (until D17 took the
  agent's channel, and with it every retired action's answer). Docs point to
  Device storage for clearing Vela's data, and to the browser's site-data setting only for wiping everything.
- Removed lines: the sign-out sheet's first line (`settings.signOut.desc`; the not-saved-to-Ethereum warning stays),
  "This account is a standard Safe…" (`settings.account.openInSafe`) and a lone key's subtitle
  (`settingsModals.keys.subtitleSingle`).

### Settings, top level after B18
Phone: the account (with its keys and Sign out) · Appearance (language, display currency, number, date and time
format, text size, theme) · Advanced (Networks, Add network, Service endpoints, Device storage) · About · Feedback.
Desktop nav: Account, Appearance, Networks, Service endpoints, Device storage, About, Feedback. (Connected sites, the
extension's, went with D15; Vela Connect's grants are listed and revoked under Device storage.)

### Owner, at go-live
Keep `sign.getvela.app` deployed through the transition (older builds still open it), then retire it; drop the
`signing-page` job from branch protection's required checks.

D15 (2026-12-14): deploy getvela.app so `/download/extension` and `/extension/latest.json` answer with the retired
extension's page (308 and 410); drop the `Web extension package` checks from branch protection if listed; the R2
bucket `vela-downloads` now holds only bug-report screenshots (the download mirror is gone). (D18: those were deleted
2026-12-15, and nothing binds the bucket any more.)

## Design — D16, part 1 (2026-12-14)

### Decisions taken by best practice
| | Decision | Why |
|---|---|---|
| D16-1 | **One canonical place per specification.** VELA-RELAY-API-001 and ELUME-API-001 live in `docs/spec/<id>/` (README + machine-readable document); the services' own docs point there (`services/vela-relay/src/app/rpc/handlers/README.md`, `services/elume/docs/api.md`). **SignThis's protocol text stays in `services/signthis`** (`SPEC.md`, `CHANNELS.md`, `DEPLOY.md`, en authoritative, zh translations), and `docs/spec/SIGNTHIS-PROTOCOL-001/` gives it its identifier, schemas, the requester's checks (§4) and `normative.json`, the SHA-256 of each normative file as published. | SignThis is a project of its own whose site renders those files in two languages; moving them would break its site or duplicate them. The identifier page restates nothing; it cites. |
| D16-2 | **Append-only, enforced.** `scripts/spec/check-interface-specs.mjs` fails when SignThis's normative files no longer hash to the last revision of `normative.json` (an edit appends a revision saying why, or is SIGNTHIS-PROTOCOL-002); Elume's served OpenAPI must equal the published `openapi.json`; the relay's answers must validate against `openrpc.json`. Each README ends with its evolution rule and an amendments/errata list. | A specification that can drift silently is not fixed. |
| D16-3 | **One validator, no dependency**: `scripts/spec/json-schema.mjs` (the JSON Schema 2020-12 subset the documents use; any other keyword is refused) for the JS sides — SignThis (bun), Elume and the wallet (vitest), the independent client (node) — and the same subset in Rust in the relay's test code (`regex-automata`, already in its tree, as a dev-dependency for `pattern`). | No new supply chain for a check; a schema cannot say more than is checked. |
| D16-4 | **The relay's guard reads chain 1 through the relay's own Ethereum RPC** (`VELA_RELAY_EXECUTOR_RPC_URLS["1"]`, then Alchemy and the chain directory; the Worker: its trusted reader), never `x-vela-rpc-url`; it runs before anything is read for the fee or written; it applies only to `eth_sendUserOperation` (an estimate commits nothing). Codes `-32040` / `-32041` in the implementation-defined server range, clear of EIP-1474's `-32000…-32006`, with `data.reason` `not_saved_to_ethereum` / `ethereum_unreadable`. | The caller's word is never the guard's evidence; a refusal that is retryable must look different from one that is not. |
| D16-5 | **Appendix A is amended in place**, not by erratum: VELA-ACCOUNT-001 is not yet published (it is not on `main`). | The append-only rule binds from publication. |
| D16-6 | **Elume's OpenAPI is corrected at publication**: it lacked schemas for `GET /api/v1/account`, `POST /api/v1/explain` and `DELETE /api/v1/clients/{id}` (added: `Account`, `ExplainResponse`, `ClientRemoved`), and described `overview.*_state` as strings where the server sends `{kind}` objects (fixed; found by the new conformance test). No answer changed. | The published document must describe what the server sends. |
| D16-7 | **The wallet's side**: the web wallet's relay requests are captured at its relay transport (`rpcCall`, `poolBundlerCall`) while it submits the VELA-ACCOUNT-001 vector operation, estimates, quotes and follows, and are validated against `openrpc.json`, the relay answering with the document's own examples; SignThis: the core's request and answer vectors (regenerated byte for byte by the core) against the schemas, and its pins against SignThis's releases. Elume has no client here (D11). | Test what the client actually sends, where it leaves. |

### Left for later
- ~~SignThis's own site footer still says "SignThis v1 is a draft." in its 15 locales~~ — done in part 2 (D16-14).

## Design — D16, part 2 (2026-12-14)

**The ask (owner).** From the whitepaper alone, an AI agent (ChatGPT, Claude Code…) can create a Vela account (the
person creates a passkey on SignThis; the agent gets the public key and computes the address), build a transaction
(nonce, callData, the in-band fee, the relay's gas figures, UserOp v0.7), give the person a SignThis link, take the
answer back, encode the signature, submit through Vela Relay and follow the receipt — on Vela's SignThis or the
person's own (checked: fetch-and-hash against pinned releases, origin = endpoint, rpId compatibility; a modified
deployment refused). The first transaction is on Ethereum mainnet; until then the wallet is not recoverable and the
agent says so. Friendly for humans too.

### Decisions taken by best practice
| | Decision | Why |
|---|---|---|
| D16-8 | **Whitepaper A.13, "Agent walkthrough / 智能体操作流程"**, en + zh: thirteen numbered parts, each a plain paragraph then the exact procedure, what to tell the person, the errors (relay and SignThis) and what an agent MUST NOT do, and one worked example with real values. It adds no rule about the account; A.1–A.12 and the interface specifications govern. | An agent needs order and exact steps; the account's rules stay in one place. |
| D16-9 | **The worked example is a vector**: `vectors.json` → `walkthrough` (test key 1 alone: create, address, the save on Ethereum, 25 USDC on Base), made by the core in `spec_account_001.rs`, whose own SignThis acceptance (`signthis::answer::accept_create`, `accept_over`) takes both answers; recomputed from A.13's steps by `independent-client.mjs` (174 items); the whitepaper's code blocks are filled from it and `machine-files.test.ts` fails when either language shows another value. Gas estimates: a local relay over forks; gas prices and the quote: Vela's relay, 14 Dec 2026; `validUntil` fixed (2100) so the harness can execute both operations. | A hand-copied example rots; one that CI regenerates cannot. |
| D16-10 | **An agent uses the URL channel without an app tag** (`#r=`, base64url without padding; CHANNELS §1): the person opens the link, the page shows the answer for copying, the person pastes it back; the paste channel is the fallback. An answer may come back as its JSON, the `SIGNTHIS ANSWER` block or the `signthis://sign-result?r=` address. No change to SignThis's page (a change is a new `H`). | It is the one channel that needs no browser on the agent's side and no app on the person's, and the release in use already supports it. |
| D16-11 | **getvela.app serves the files for programs**, prerendered from one list (`src/lib/content/machine-files.ts`): `/whitepaper.md`, `/zh/whitepaper.md`, `/spec/<id>/<file>` for every file of `docs/spec/` and SignThis's `SPEC.md`, `CHANNELS.md`, `DEPLOY.md` and their Chinese translations, `/llms.txt` (llmstxt.org: one line each) and `/llms-full.txt` (the Markdown texts whole). Unit test and e2e: every served file is its source byte for byte; every file of `docs/spec/` is served. | A program should fetch the specification, not scrape a page; the convention is the one agents look for. |
| D16-12 | **Acceptance harness**, `scripts/spec/agent-acceptance` (its own `package.json`: Playwright, viem, noble): forks of Ethereum and Base (anvil, `--hardfork osaka`), the relay from `services/vela-relay` with Redis and Iggy in Docker, SignThis's pinned release rebuilt from its commit and served at `http://localhost:18801` and `:18802`, and at `:18803` with `sign.html` changed; `user-sign <url>` is the person (headless Chromium, a virtual authenticator whose passkeys persist between runs; prints the Answer box). The local origins are endpoints by the published rule (an `http://localhost` origin, rpId `localhost`, the pinned `H`), never by a special case. Its self-test: the relay's guard, fetch-and-hash on each origin, a creation and a signature through `user-sign`, rule 5 across origins, a decline, and the worked example executed on the forks. `BRIEF.md` is all a fresh agent gets. | The claim "an agent can do it from the whitepaper alone" is only proved by an agent that has nothing else. |
| D16-13 | **Text tightened for agents** (in place, D16-5): A.7 — through the relay `callData` is always the MultiSend form; the fee without `settlementGas` and in a stablecoin; A.8 — the relay table's `inBandFeePerGas` and `settlementGas` exist only where the relay bills by `settlementGas` (Base publishes neither); A.11 — the walkthrough vector, 174 items; SIGNTHIS-PROTOCOL-001 README — §2 (the URL channel for agents; base64url without padding; the forms an answer may come back in), §4.1 (an endpoint may be `http://localhost`, as the core admits), §4.2 (the fragment depends on the channel, not always `#ch=post`). No change to the whitepaper's body. | Each was a place where an agent following the text literally would have built something the relay or the page refuses. |
| D16-14 | **SignThis's site footer** says "SignThis v1 is published as SIGNTHIS-PROTOCOL-001." in its 15 locales (`footerStatus`). The site is built from its own sources into other files: `sign.html` and `b/<H>/` are byte-identical before and after (H `624cc5a6…` both), and every release still reproduces. | The footer contradicted the published status. |

## Design — D17, no ClientMCP (2026-12-15)

**Why.** Since D16 an AI agent uses Vela the way any program does: from the whitepaper's A.13 walkthrough it builds
the operation, the person confirms it on SignThis, and Vela Relay sends it. That path needs nothing in the wallet. The
in-wallet channel did: a long-lived outbound WebSocket to a ClientMCP bridge, which by default was clientmcp.dev — a
third party the wallet signed in to and handed its tools to. A service in the wallet's path is a trust premise the core
principle rules out ("services are never a trust premise"), and two ways for an agent to act would be two sets of rules
to keep true.

**What went.**
- Web: the ClientMCP client and bridge (`src/lib/agent/*`), the clientmcp.dev sign-in (OAuth with PKCE) and its
  `/clientmcp` route, the AI agent group on Service endpoints and its overview row, the agent's bar and approval over
  every page, its opinion card on the signing sheet ("Your AI agent's opinion") and the review's "Drafted by your AI
  agent" marker, and the agent's e2e and live suites.
- Core: `clientmcp_link` and its wasm exports; `app::agent_review` (the agent's review and advice; the one helper the
  signing sheet still uses, `plain_text`, moved to `app::invisible_chars`); in `app::intents` the agent actor, its
  grants and allowed wallets (spec 107 E8), `authorize`'s agent branch, risk and the tools' catalog and JSON
  schemas, `configure_agent`, the actions only an agent asked for (`show`, `prepare_transfer`, `submit_transfer`,
  `cancel_transfer`, `prepare_batch_transfer`, `add_token`, `set_network_endpoint`, `set_only_my_node`,
  `set_service_endpoint`), the retired-action answers, and the reason codes only an agent met (`person_only`,
  `agent_off`, `wallet_not_allowed`, `approval_timed_out`, `stopped`, `busy`, `not_activated`); in
  `app::intent_rules` a transfer's progress, the agent's reads (`vela_state`, `vela_review`) and approval details.
  Their i18n keys (`settings.agent`, `settings.services.{agentConnectedOne, agentConnected, notConnected}`,
  `componentsUi.signing.agentAdvice`, `send.draftedByAgent`).

**What stays.** The intents, for the person: the wallet page, the account switcher, Vela Connect's space switch, the
network space layer and Settings ask through them (`switch_account`, `set_preference`, `remove_wallet`, `sign_out`,
`clear_storage_item`, `clear_caches`, `delete_activity`, `set_balance_privacy`, `refresh_balances`,
`set_network_space`, `add_network`, `remove_network`, `reset_service_endpoints`), each checked by the core and
answered only once its change is seen. The whitepaper's A.13 and `scripts/spec/agent-acceptance` are the agent's
path and stay.

**Stored data.** `vela.agent` (on/off, the bridge address, its client token, the wallets it could use) and every
`vela.agent.*` key (the clientmcp.dev installation id; a tab's pending sign-in, in `sessionStorage`) are retired
(`storage_catalog::RETIRED_KEYS`, `RETIRED_PREFIXES`): the web deletes them on start, from `localStorage` and
`sessionStorage` alike.

Specs 103, 106, 107 and 108 are superseded by this decision and kept as history.

## Design — D18, no in-app reports (2026-12-15)

**Why.** Send feedback filed a GitHub issue through getvela.app's `/api/bug-report`: a Worker holding a GitHub token,
storing screenshots in R2, rate-limiting by IP. The wallet worked only as well as that service did, and its fallback
was a prefilled form carrying device details. The wallet depends on no backend issue service, so the feature goes and
the service with it. The way to reach the maintainers is the repository's issues (D13).

**What went.**
- Web wallet: Settings' Send feedback (the phone row and its sheet, the desktop nav entry and its panel), the report
  sheet itself (`FeedbackBody`, its draft, send and screenshot preparation), the outcome toast's report half, the
  relay stops' "Report this" (both stops on a network Vela ships), the RPC fix's "Still not working? Report it" link,
  the report's device details and the failure counters that fed them (`services/metrics.ts`, the panel's
  `submit.*` / `fee.quote_failed.*` counts). The relay stops and the RPC fix keep their own explanation; the signing
  sheet's fee diagnosis stays a console line. The notice toast stays for the app's own notices (a node of the
  person's that stopped answering), now `ui/notice-toast`.
- Core: `bug_report_url` in `service_defaults` (the generated `serviceDefaults.ts` and the production-writes vector
  follow), `SendView.relay_report` (`SendRelayReport`, the text the stops filed); the i18n keys
  (`componentsUi.bugReport`, `settings.feedback`, `componentsUi.{treasuryBootstrap, relayUnreachable}.reportBtn`,
  `assets.rpcReport`, `assets.chainFallback`); the stops' `operatorLead`s no longer say "telling them".
- getvela.app: `/api/bug-report` and `/api/bug-report/attachments/*`, `lib/server/bug-report.ts`, the
  `GITHUB_BUG_TOKEN` / `GITHUB_BUG_REPO` variables, the `DOWNLOADS` R2 binding (nothing else used it), the CORS
  handling that only `/api/*` needed, and the privacy, delete and support pages' report sections: the wallet sends no
  reports.

**What was added.** About's "Report a problem" / 「报告问题」 row, a plain link to
`https://github.com/atshelchin/vela-wallet/issues` — nothing prefilled, nothing sent.

**Stored data.** `vela.panel.counts` (a tab's failure counts for the report, in `sessionStorage`) is retired
(`storage_catalog::RETIRED_KEYS`); the web deletes it on start. The report's draft was never stored.

**Owner, after deploy.** Delete the getvela Worker's GitHub-token secret: `bunx wrangler secret delete
GITHUB_BUG_TOKEN` (in `app-web/getvela.app`), and revoke that token on GitHub. The R2 screenshots in `vela-downloads`
(`bug-attachments/`) were already deleted on 2026-12-15.
