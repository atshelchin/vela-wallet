# sub3 — Circle Developer Grant application (draft)

> Draft for the Circle Grants portal (https://www.circle.com/grant → circle.questbook.app). Each section below maps to
> what the portal asks for: business details, Circle and Arc integrations, product roadmap, proposed milestones.
> Fill in every `[TODO: …]` before submitting, and refresh the numbers in "Traction" on the day you submit.

---

## 1. Project at a glance

| | |
|---|---|
| Name | sub3 |
| One-liner | Wallet sign-in and USDC subscriptions for any web app, settled on Arc — integrated in minutes, by a person or by a coding agent |
| Website | https://sub3.dev (sandbox: https://sub3.dev/sandbox) |
| Live demo | https://demo.sub3.dev (Arc Mainnet) · https://demo.sub3.dev/sandbox/ (Arc Testnet) |
| Contract | `0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7` on Arc Mainnet (5042) and Arc Testnet (5042002), source verified on the Arc explorer |
| Specification | https://sub3.dev/spec (frozen at v2.0.0) · agent guide: https://sub3.dev/llms.txt |
| Stage | Live on Arc Mainnet since 2026-11-12 |
| Team | [TODO: names or handles, roles, links (GitHub / X), location] |
| Entity | [TODO: individual or company, jurisdiction] |
| Contact | [TODO: email] |

---

## 2. Problem

Charging for a web app in stablecoins is still harder than it should be:

- **Subscriptions are the hard part, not transfers.** A one-off USDC transfer is easy. Monthly plans, upgrades,
  renewals, lifetime purchases and prepaid credits need entitlement logic that every app re-implements, usually with
  a database, webhooks and reconciliation.
- **Sign-in and payment are separate problems** that developers stitch together: a wallet connector, a message to
  sign, a session, a payment flow, and a way to check afterwards who paid for what.
- **Card processors are the default** because they come as one package: hosted checkout, customer portal, an API to
  ask "is this user subscribed?". Stablecoin payments have no equivalent that is equally simple to integrate.
- **More and more code is written by AI coding agents**, which need an integration they can follow end to end
  without a dashboard login, API keys or webhooks.

## 3. Solution

sub3 is that package, on Arc:

1. **Hosted sign-in** (`/login`): the user connects any wallet — a browser wallet, or a phone wallet by QR code — and
   signs one message (EIP-4361, ERC-1271 for smart accounts). The app receives a short-lived EdDSA session token
   it verifies against sub3's public keys.
2. **Hosted checkout** (`/checkout`): monthly tiers with levels (a year costs 10 months; upgrades start at once,
   downgrades wait for the period to end), lifetime items, and credit packs. Every payment goes **straight from the
   payer to the merchant in the same transaction**, minus sub3's fee. sub3 never holds funds.
3. **One question to ask** (`GET /v1/access`): what this user may use right now — tier, level, lifetime items,
   allowance cycle — read from the chain. Credit packs come back as receipts (`GET /v1/orders`) the app credits once.
4. **No API keys, no webhooks, no database to run.** The contract is the source of truth; the API is public,
   read-only and free.
5. **Agent-native.** The developer gives their coding agent one sentence — *"Add sub3 to this app for my product
   acme/app, following https://sub3.dev/llms.txt"* — and the guide, runnable examples and a frozen specification
   take it the rest of the way, sandbox first, then production by changing one setting.

**Business model.** A protocol fee of 1% + $0.05 per payment and a one-time $20 merchant registration, both paid on
chain to sub3's treasury Safe in the same transaction as the payment. Revenue grows with payment volume on Arc;
the service has no per-merchant cost beyond reading the chain, so it can sustain itself without ongoing grants.

## 4. Why Arc

- **USDC is the gas token.** Payer and merchant deal in one asset; a subscription payment costs about a cent in gas
  (measured: ~308k gas for a renewal, ~517k for a new customer's first payment; ≈ $0.008–0.013 at the 25 gwei
  observed on Arc Mainnet). No second token to explain to non-crypto users.
- **Settlement is the product.** Each payment is a single transaction that splits USDC between merchant and
  treasury and records the entitlement; sub3's API reads it back directly. Fast, final settlement on Arc is what
  lets an app grant access right after the checkout closes.
- **Circle's stack around it.** Gateway and CCTP bring USDC from other chains to Arc, and Circle Wallets give
  people without a wallet one — exactly the two gaps between "a developer integrated sub3" and "any user can pay".

## 5. Circle and Arc integrations

**Live today**

| Integration | How sub3 uses it |
|---|---|
| Arc Mainnet + Arc Testnet | The `Sub3Checkout` contract at the same address on both (CREATE2), treasury a 2-of-3 Safe; production at sub3.dev, a full sandbox at sub3.dev/sandbox |
| USDC (`0x3600…0000`) | Every price, payment, fee and registration; gas paid in USDC |

**Planned (this grant)** — see `milestones.md` for scope and acceptance criteria:

| Integration | What it unlocks |
|---|---|
| **Circle Gateway / CCTP V2** (Arc = domain 26) | Pay with USDC held on Base, Ethereum, Arbitrum and other chains; the merchant is paid on Arc. Built into the hosted checkout; the contract does not change |
| **Circle Wallets — Modular Wallets** (passkey smart accounts, supported on Arc) | People without a crypto wallet sign in and pay with a passkey; sub3 already accepts smart-account sign-in (ERC-1271) |
| **Circle Nanopayments / x402** (as Arc mainnet support allows) | AI agents pay per call or top up credits programmatically, priced in USDC, settling on Arc |

## 6. What is built (proof of execution)

- `Sub3Checkout` (Solidity 0.8.30): merchants with permanent handles, products, three item kinds, memberships with
  levels and allowance cycles, upgrades, order receipts keyed by payer and order id, on-chain statistics at four
  levels, a single `Paid` event. No owner, not upgradeable, not pausable.
- Tests: 56 Foundry tests including fuzzing and 4 invariants (contract holds nothing; every unit paid reaches payee
  or treasury; statistics match balances; memberships only move forward); 100% line and function coverage of the
  contract; Slither triaged. See `security.md`.
- API and relay: one Rust Cloudflare Worker serving production and the sandbox (separate networks, signing keys and
  sessions), with RPC fallback; a PeerConnect relay for phone wallets.
- Hosted pages and merchant dashboard (SvelteKit), a local deployer page (EIP-6963 wallet, Safe initialization,
  Blockscout verification), an indexer that rebuilds statistics from events, runnable Node and Cloudflare examples, a
  CLI, and a fake API for integrators' tests.
- Frozen public specification (v2.0.0) and an `llms.txt` guide for coding agents.

## 7. Traction

> Refresh on the day you submit: `curl https://sub3.dev/v1/stats` and `curl https://sub3.dev/sandbox/v1/stats`.

| | Arc Mainnet | Arc Testnet (sandbox) |
|---|---|---|
| Merchants | 1 | 3 |
| Payments | 2 | 6 |
| Volume | $0.60 | $9.70 (test USDC) |

As of 2026-11-12 (mainnet went live that day). [TODO: merchants onboarded since, pilot partners, quotes, the apps
of your own now charging through sub3, any developer or agent integrations you know of.]

## 8. Roadmap

| When | What |
|---|---|
| Done (v2.0.0) | Arc Mainnet launch: contract, hosted sign-in and checkout, API, dashboard, sandbox, agent guide, demo |
| Milestone 1 | Cross-chain checkout with Circle Gateway / CCTP |
| Milestone 2 | Passkey wallets with Circle Modular Wallets |
| Milestone 3 | Payments by AI agents (Nanopayments / x402 where available on Arc) |
| Milestone 4 | Independent security review and merchant growth on Arc Mainnet |
| Later | Customer portal (manage and cancel), EURC pricing, more Circle-supported chains as pay-in sources |

## 9. Milestones and budget

Summary below; full acceptance criteria in `milestones.md`.

| | Deliverable | Acceptance | Weeks | USDC |
|---|---|---|---|---|
| M1 | Cross-chain checkout (Gateway / CCTP) | Live in sandbox and production; docs; demo video; ≥ [TODO] cross-chain payments | 6 | [TODO: e.g. 7,000] |
| M2 | Passkey wallets (Modular Wallets) | Sign-in and payment with a passkey on Arc Mainnet; docs; demo | 6 | [TODO: e.g. 5,000] |
| M3 | Agent payments | An agent pays sub3-priced endpoints or buys credits without a human; reference integration | 6 | [TODO: e.g. 4,000] |
| M4 | Security review + growth | Independent review published; ≥ [TODO: 20] merchants and $[TODO] monthly volume on Arc Mainnet | 8 | [TODO: e.g. 4,000] |
| | | | **Total** | [TODO: e.g. 20,000] |

## 10. Ecosystem impact

- **Recurring USDC flows on Arc.** Subscriptions are repeat payments by design: every merchant adds monthly volume,
  not one transaction.
- **A path from other chains to Arc.** With Gateway / CCTP in checkout, users bring USDC from wherever they hold it,
  and it settles on Arc.
- **New users for USDC.** Passkey wallets let people who have never used crypto pay a subscription in USDC.
- **Agents as builders and as customers.** Coding agents integrate sub3 from one sentence; with agent payments,
  agents also pay for services in USDC on Arc.
- **Open, frozen interface.** The contract source is verified, the specification is public and frozen, and the
  sandbox is free, so anyone can build on it.

## 11. Team

[TODO: for each person — name or handle, role, relevant background, shipped products with links (e.g. Vela Wallet,
biubiu.tools), GitHub / X. Evaluators weigh "proven shipping ability" and "clear technical ownership".]

## 12. Links

- Product: https://sub3.dev · Sandbox: https://sub3.dev/sandbox · Dashboard: https://sub3.dev/dashboard
- Demo: https://demo.sub3.dev
- Specification: https://sub3.dev/spec · Agent guide: https://sub3.dev/llms.txt · Examples: https://sub3.dev/examples.txt
- Contract on Arc Mainnet: https://explorer.arc.io/address/0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7
- Contract on Arc Testnet: https://explorer.testnet.arc.io/address/0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7
- Demo video: [TODO: link]
- Supporting documents: `architecture.md`, `security.md`, `milestones.md`
