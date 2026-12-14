# Technical review: likely questions and answers

> Preparation for the finalist review with Circle's Ecosystem, Ventures, Product and BD teams. Answers are drafts in
> English; adjust to your own words. Notes for you (in Chinese) follow some answers.

### Why does this need to be on Arc rather than any EVM chain?

USDC is Arc's gas token, so payer and merchant deal in one asset end to end — a subscription costs about a cent in
USDC gas and there is no second token to explain. Settlement is what sub3 sells: one transaction records the
entitlement and pays the merchant, and the app grants access right after. And the Circle stack around Arc —
Gateway, CCTP, Wallets — fills exactly the gaps we have: users whose USDC is elsewhere, and users with no wallet.

### What stops Stripe, Coinbase or another team from building this?

Nothing stops a payments company from adding stablecoins; several have. sub3's bet is narrower: subscription
entitlements as a public, on-chain primitive on Arc, integrated by coding agents in minutes, with no account, key
or webhook. What compounds is (1) being the integration agents reach for — a frozen spec, `llms.txt`, runnable
examples; (2) trust — an immutable, non-custodial contract with a public record; (3) merchants and payers already on
it. The grant accelerates the parts that make it usable by everyone: cross-chain pay-in and passkey wallets.

> 备注：这个问题大概率会问，别回避，承认别人能做，强调"agent 原生 + 链上公开原语 + Arc 上先发"。

### How do you make money, and is it sustainable without grants?

1% + $0.05 per payment and $20 per merchant registration, paid on chain to our treasury in the same transaction.
Running costs are a Cloudflare Worker and RPC; there is no per-merchant cost. Revenue scales with volume on Arc.

### The contract is immutable. What happens if you find a bug?

Funds are not at risk because the contract holds none. A fix ships as a new contract version with a new salt
(`sub3.checkout.v3`); the specification's change policy keeps v2 readable and supported, and the API reads both.
Merchants move by creating their product on the new version; payers see no difference.

### Why no audit yet, and what is your plan?

We launched with 56 tests, fuzzing, four invariants run at 256,000 calls, full line coverage and triaged static
analysis, and with a non-custodial design that limits the worst case to entitlement errors. An independent review is
milestone M4 and is the main cost in it; findings will be published.

### Gateway or CCTP for cross-chain checkout?

Both support Arc (domain 26). Gateway gives a unified balance and near-instant transfers, suited to repeat payers;
CCTP V2 is a one-off burn-and-mint, and its Forwarding Service can execute on Arc so the payer needs no Arc gas. We
will measure latency and cost on testnets in the first week of M1 and may use both: Gateway for returning payers,
CCTP for one-off payments.

> 备注：Arc 作为"源链"不支持 CCTP Fast Transfer，但我们是"转入 Arc"，Base/Ethereum 作源链可用 Fast Transfer。

### How do passkey wallets pay gas?

Circle Modular Wallets are smart accounts (MSCA) on Arc; user operations pay gas in USDC, which the user already holds
to pay the subscription, or a paymaster sponsors it where Circle allows. Sign-in works today: the API verifies
smart-account signatures with ERC-1271.

### How do you know the usage numbers are real?

They are read from the contract (`/v1/stats`) and can be rebuilt by anyone from `Paid` events with our open indexer,
which fails if events and on-chain counters disagree.

### What about compliance (sanctions, KYC)?

sub3 never holds or transmits funds on behalf of others; payments go from payer to merchant in one transaction. We
screen nothing ourselves today. [TODO: decide and state your position — e.g. blocking sanctioned addresses in the
hosted pages, terms that put merchants responsible for their own customers' compliance.]

> 备注：这个需要你自己定立场，最好咨询懂合规的人。Circle 会对获批者做筛查。

### Who is on the team and who owns what?

[TODO: who wrote the contract, the API, the website; who will build each milestone; time commitment (full-time?).]

### What do you need from Circle besides funding?

Technical guidance on Gateway vs CCTP for checkout, early access or limits for Modular Wallets and Nanopayments on Arc
Mainnet, and co-marketing to merchants and developers building on Arc.
