# sub3 — architecture

> Supporting document for the Circle Developer Grant application. The authoritative interface is the frozen
> specification at https://sub3.dev/spec.

## Today (v2.0.0, live on Arc Mainnet)

```
            the merchant's app                                        sub3.dev (one Cloudflare Worker)
 ┌─────────────────────────────────┐                     ┌──────────────────────────────────────────────┐
 │ frontend: "Sign in" / "Subscribe"│── redirect/popup ──▶│ hosted pages  /login  /checkout  /connect     │
 │                                  │◀── result ──────────│ (production at /, sandbox under /sandbox)     │
 │ backend: verify JWT (JWKS),      │                     │                                                │
 │   GET /v1/access, GET /v1/orders │── HTTPS ───────────▶│ public API /v1/*  (read-only, no keys)         │
 └─────────────────────────────────┘                     │ PeerConnect relay /relay (phone wallets by QR) │
                                                          └───────────────┬──────────────────────────────┘
                     user's wallet (browser, or phone via QR)             │ eth_call
                                 │ sign-in: EIP-4361 / ERC-1271           ▼
                                 │ payment: one transaction     ┌──────────────────────────────────────────┐
                                 └─────────────────────────────▶│ Sub3Checkout on Arc (0x5F7c…dF7)          │
                                                                │ USDC: payer → merchant payTo (net)        │
                                                                │       payer → treasury Safe (fee)         │
                                                                │ memberships · receipts · stats · Paid     │
                                                                └──────────────────────────────────────────┘
```

**Flow of a subscription payment**

1. The app sends the user to `https://sub3.dev/checkout?product=acme/app&item=pro` (or the sandbox equivalent).
2. The page reads the product, price and the user's current membership from the chain, and decides: new purchase,
   renewal, upgrade, or blocked (a downgrade waits for the period to end).
3. The user's wallet approves USDC and calls `subscribe(productId, tierId, months, beneficiary, expectedPrice,
   orderId)`. In that one transaction the contract checks the price the user saw, records the membership and the
   receipt, updates statistics, emits `Paid`, and moves USDC to the merchant and to sub3's treasury. The contract
   never holds a balance.
4. The page returns `{payer, orderId, txHash}` to the app, which asks `GET /v1/access` (or `GET /v1/orders` for
   packs). The answer comes from the chain, so the app never trusts the browser's word.

**Components**

| Component | Technology | Notes |
|---|---|---|
| `Sub3Checkout` | Solidity 0.8.30, Foundry, OpenZeppelin SafeERC20 | Same address on every chain (CREATE2 via `0x4e59…956C`); no owner; immutable |
| Treasury | Safe 1.5.0, 2 of 3 | Receives fees only; same address on every chain |
| API + relay + website | Rust (workers-rs, alloy) on Cloudflare Workers; SvelteKit, prerendered | One Worker serves production and the sandbox, each with its own network config, signing keys and sessions |
| Session tokens | EdDSA (Ed25519) JWT, JWKS at `/.well-known/jwks.json` | Issuer per environment (`https://sub3.dev`, `https://sub3.dev/sandbox`) |
| Indexer | Node, viem | Rebuilds every statistic from `Paid` events and checks them against the contract's counters |
| RPC | Alchemy, then Arc's public RPC | Failed calls retried on the next endpoint |

## Planned with Circle products (this grant)

```
 payer's USDC on Base / Ethereum / Arbitrum
            │
            │  M1: Circle Gateway (Arc = domain 26) or CCTP V2 + Forwarding Service
            ▼
 payer's USDC on Arc ──────────────▶ Sub3Checkout.subscribe(...) ──▶ merchant on Arc
            ▲
            │  M2: Circle Modular Wallet (passkey MSCA on Arc), ERC-1271 sign-in
 new user without a wallet

 AI agent (Circle developer-controlled wallet)
            │  M3: buys credits / pays per call (Nanopayments + x402 where available on Arc)
            ▼
 merchant's endpoint ◀── sub3 receipts / access ── Arc
```

All three are added in the hosted pages and the API. The contract and its frozen interface stay as they are, so
existing merchants get the new ways to pay without changing their integration.

## Environments

| Environment | URL | Chain | Purpose |
|---|---|---|---|
| Production | https://sub3.dev | Arc Mainnet (5042) | Real payments |
| Sandbox | https://sub3.dev/sandbox | Arc Testnet (5042002) | Integrators build and test with free test USDC; always the same code as production |
| Staging | https://staging.sub3.dev/sandbox | Arc Testnet | The next release, tested before it ships |
