# sub3 — proposed milestones

> Proposal for the Circle Developer Grant. Final milestones are agreed with Circle after review; amounts marked
> `[TODO]` are for the applicant to set. Every milestone ends in something a reviewer can check without trusting us:
> a live URL, a transaction on Arc, published code paths or documents, and a usage number read from the chain.

## Principles

- **Contract unchanged.** `Sub3Checkout` is immutable and its interface frozen (v2.0.0). Every milestone below is
  built in the hosted pages, the API and the tooling around it, so merchants never migrate.
- **Sandbox first.** Each feature ships to https://sub3.dev/sandbox (Arc Testnet) and is demonstrated there before it
  reaches production.
- **Measured on chain.** Usage numbers come from `GET /v1/stats` and from the `Paid` events (the open indexer
  rebuilds them), not from our own analytics.

---

## M0 — Arc Mainnet launch (done, not funded)

Contract `0x5F7c…dF7` on Arc Mainnet and Testnet; hosted sign-in and checkout; public API; merchant dashboard;
sandbox; frozen specification; agent guide; live demo at https://demo.sub3.dev. Listed to show what the grant builds
on.

---

## M1 — Cross-chain checkout (Circle Gateway / CCTP V2)

**Goal.** A payer whose USDC is on another chain can pay without bridging by hand; the merchant is paid on Arc.

**Scope**
- In the hosted checkout, "Pay with" offers USDC on Base, Ethereum and Arbitrum in addition to Arc.
- The page moves the payer's USDC to Arc with Circle Gateway (Arc is domain 26), or CCTP V2 standard transfer with the
  Forwarding Service so the payer needs no gas on Arc, then completes the same `subscribe` / `buyLifetime` / `buyPack`
  call on Arc. The choice between Gateway and CCTP is made in the first week, on measured latency and cost.
- Clear states for the payer: amount on the source chain, time to settle, what happens if they leave the page.
- Docs and llms.txt updated; nothing changes for integrators (they still read `/v1/access`).

**Acceptance**
1. Live on the sandbox (testnets) and on production (mainnets).
2. A recorded end-to-end payment from Base to a merchant on Arc Mainnet, with both transactions linked.
3. Public documentation of the flow and its failure handling.
4. [TODO: e.g. ≥ 30 cross-chain payments on Arc Mainnet within 30 days of launch].

**Timeline** 6 weeks · **Amount** [TODO]

---

## M2 — Passkey wallets (Circle Modular Wallets)

**Goal.** Someone without a crypto wallet can sign in and pay a subscription with a passkey.

**Scope**
- "Continue with a passkey" on the hosted sign-in and checkout pages, creating a Circle Modular Wallet (MSCA, supported
  on Arc) on the user's device.
- Sign-in verified as a smart account (ERC-1271), which the API already supports.
- Funding the new wallet: from another chain through M1, or from a USDC transfer to its address.
- Gas: user operations on Arc paid in USDC, or sponsored where Circle's paymaster allows.

**Acceptance**
1. Live on sandbox and production.
2. A recorded flow: new user → passkey → pays a subscription on Arc Mainnet → the app grants access.
3. [TODO: e.g. ≥ 20% of new payers in the first month use a passkey wallet].

**Timeline** 6 weeks · **Amount** [TODO]

---

## M3 — Payments by AI agents

**Goal.** An AI agent, not only a person, can pay for a sub3-priced product in USDC on Arc.

**Scope**
- An agent-facing purchase path for credit packs and usage-priced items: an agent with a Circle developer-controlled
  wallet buys credits through the API without a browser.
- Where Circle Nanopayments (x402) is available on Arc Mainnet: per-call pricing for merchants' endpoints, with the
  merchant's ledger credited from settled payments. Otherwise, the same flow on credit packs, with Nanopayments added
  when it is available.
- A reference agent integration and an `llms.txt` section for agents as buyers.

**Acceptance**
1. A recorded run: an agent discovers a product, pays in USDC on Arc Mainnet, and uses what it bought.
2. Reference code and docs published.
3. [TODO: e.g. ≥ 3 merchants accepting agent payments].

**Timeline** 6 weeks · **Amount** [TODO]

---

## M4 — Security review and growth on Arc Mainnet

**Goal.** Make sub3 safe to recommend widely, and show recurring volume on Arc.

**Scope**
- Independent review of `Sub3Checkout` (an audit firm or an audit contest), findings and responses published. The
  contract is immutable: any finding that needs a code change ships as a new versioned contract under the change
  policy of the specification.
- Merchant onboarding: guides, office hours, integrations with popular frameworks.
- A public statistics page backed by the open indexer.

**Acceptance**
1. Review report published.
2. [TODO: e.g. ≥ 20 merchants live on Arc Mainnet and ≥ $[TODO] monthly payment volume], read from `/v1/stats`.

**Timeline** 8 weeks · **Amount** [TODO]

---

## Budget summary

| | USDC | Main costs |
|---|---|---|
| M1 | [TODO] | Engineering, testnet and mainnet test payments |
| M2 | [TODO] | Engineering, Circle Wallets usage |
| M3 | [TODO] | Engineering, reference agent |
| M4 | [TODO] | Security review (the largest single cost), onboarding |
| **Total** | [TODO] | |

Infrastructure (Cloudflare, RPC) is already paid from sub3's own budget and later from its fees; the grant funds
building, not running.
