# Subscription changes: agreed rules and implementation specification

Status: implemented in the working tree as opt-in membership products on the new contract, with dedicated
`upgrade`, authoritative `/v1/membership`, checkout disclosure and runnable subscription/hybrid demos. Existing
independent-plan products stay independent. Enable API `memberships: true` only after deploying the new ABI.
See [examples/node/README.md](examples/node/README.md) and [Memberships.t.sol](contracts/test/Memberships.t.sol).

## Environments

Production uses Arc Mainnet (5042); sandbox uses Arc Testnet (5042002). Each has its own site, API, contract,
membership state, payment orders, sessions and usage ledger. Never merge them. The same wallet or product ID in
both environments does not share access or credits. Local Anvil remains a development fixture only.

## Product model

For the first membership release, a product has **one subscription tier per beneficiary**. Its recurring plans are
mutually exclusive. Independently stackable subscriptions should be separate products. Credit packs are repeatable
purchases alongside this membership and do not change its tier, expiry or allowance cycle.

The developer assigns explicit tier levels. A higher price, longer billing period or plan-list position does not
make a plan a higher tier. Monthly and annual variants can have the same level.

## Rules

| Action | Payment | Membership | Subscription allowance | Purchased credits |
|---|---|---|---|---|
| First purchase, or purchase after expiry | Full price | New cycle starts at confirmed payment time | Full allowance for the new cycle | Preserved |
| Buy a credit pack | Full pack price × quantity | Unchanged | Unchanged | Add verified order exactly once |
| Renew the same recurring plan | Full price | Extend the paid term after existing expiry | New allowance only when each cycle actually starts | Preserved |
| Immediately upgrade to a strictly higher tier | Full price for one target period | Old membership and all remaining prepaid time end; new cycle starts now | Old cycle's remaining allowance expires; grant the target cycle's full allowance once | Preserved |
| Downgrade or change billing cadence at the same tier | Buy after existing membership expires | Existing tier stays through its expiry | Existing rules until expiry | Preserved |

Immediate upgrades use the same wallet/account. There is **no proration, price-difference charge, credit for unused
time, automatic refund, carry-over of old subscription allowance, or automatic recurring charge**. The new plan's
full price applies even if the old plan was bought recently or its allowance has already been exhausted. Buying a
new full cycle is a paid purchase; it must not be offered as a free way to reset allowance.

An upgrade from a monthly lower tier to an annual higher tier also pays the full annual price and starts a new
annual term. An annual lower tier upgrading to a monthly higher tier gives up all remaining annual time. The
checkout must display that loss explicitly. Same-tier monthly/annual changes wait until expiry. No lower-tier
immediate replacement is offered.

Lifetime plans are excluded from immediate tier replacement in the first release: a recurring plan cannot cancel
permanent rights, and permanent access does not imply unlimited credits or a recurring allowance. Offer lifetime
access as a separate product until it has its own explicit allowance policy. Existing lifetime subscriptions remain
valid under the legacy access path.

There is no prepaid downgrade reservation. "Next cycle" means the user chooses and purchases their next plan after
the current paid term expires. If they previously prepaid multiple periods, those periods remain part of that term.

## Checkout disclosure

Before asking the wallet to pay, show:

- Current plan and paid-through date, including any prepaid periods.
- Target plan, full price, period and the fact that the new term starts immediately.
- "Your current subscription's remaining time and unused subscription allowance will end. No refund or credit
  will be issued. Credits you purchased separately will remain available."
- A clearly labelled action such as "Pay $50 and start Pro now". Require an explicit acknowledgement of the
  forfeited time/allowance; ordinary checkout for another plan must not silently perform this replacement.

Failed, rejected or unconfirmed payments keep the existing membership and allowances. Product owners changing
price, period, level or availability invalidate a stale checkout. Fees remain the normal 1% + $0.05 per payment.
Cycle anchors use the payment block's timestamp. Confirmation controls when the backend recognizes that change;
it does not move the cycle anchor to the time a browser receives the callback.

## Required contract and API behavior

Implemented behavior (new membership products only):

1. Add a single effective membership per `(product, user)` on the environment's authoritative contract, with a
   monotonically increasing membership generation, plan ID, tier level, cycle anchor, fixed period and paid-through
   date. Once membership mode is enabled, the existing ordinary subscription route must not bypass it.
2. A dedicated replacement transaction charges the full target price and changes the membership atomically.
   It pins the expected current revision and target terms. Concurrent upgrade, renewal or term-edit races fail
   instead of replacing an unexpected entitlement. A revert rolls back payment, membership and order records.
3. Only the beneficiary may replace an active membership: require the transacting wallet to be that beneficiary.
   A third party paying a gift must not be able to destroy another user's prepaid time or allowance. Ordinary
   first-purchase/renewal gifting can remain available when it cannot replace the tier.
4. Keep an immutable order identity with action type, resulting generation/revision and block number.
   Payment records/events retain amounts; current membership retains the paid period snapshot. Historical full
   membership pricing/terms are not a separate REST receipt API.
   Use `(environment, chainId, contract, payer, orderId)` for fulfillment uniqueness. Retried payments reuse the
   order ID, including recovery after reload or a lost callback.
5. Expose **effective membership** through one API response: active plan, generation, current cycle ID/start/end,
   paid-through date, block information and confirmation status. Do not ask each business backend to choose among
   multiple active plans or calculate upgrades.
6. The cycle ID includes the environment/chain/contract, product, beneficiary, generation and cycle index. Renewal
   extends the paid-through date without resetting the current cycle. Snapshot period length: an owner editing a
   plan must not retroactively change paid cycle boundaries. A changed-period renewal requires expiry/new purchase.
7. A replacement ends the superseded generation permanently. It must not reappear when the new plan expires.
   Historical per-plan subscriptions remain history and cannot authorize current membership access.
8. Legacy contracts cannot be edited by a new contract. Legacy subscriptions remain supported, but immediate
   upgrades for those users stay disabled until an explicit migration to the authoritative membership model is
   implemented and verified. Never infer migration merely because product IDs or wallet addresses match. Legacy
   paid-through time and lifetime rights must not disappear during deployment.

## Business backend behavior

The backend remains responsible for usage, with three operations: synchronize the current cycle, fulfill credit
orders idempotently, and reserve/debit usage atomically.

- Read the latest confirmed effective membership from the trusted environment. In a database transaction,
  recognize a new cycle ID, expire the previous cycle's unused allowance and initialize the new cycle's allowance
  from the plan's business configuration once. Keep purchased-credit balance unchanged. Reject stale generations
  and cycle indices; an old or delayed callback cannot restore a superseded plan or issue its allowance again.
- A callback is a hint to synchronize current state, not an instruction to grant the plan named in that callback.
  Recovery should work on sign-in or the balance screen without requiring every callback to arrive.
- Use a unique usage-operation ID and a reservation tied to the original cycle ID. An action started before an
  upgrade must not charge the new cycle again when it finishes. Failed operations release the original reservation;
  released allowance from an expired cycle does not become fresh allowance in the new cycle.
- Spend current cycle allowance first, then purchased credits. Credit order fulfillment and usage deductions are
  atomic and deduplicated. Credit packs never reset a subscription allowance cycle.

For allowance purposes, an annual plan may have monthly resets defined by the business. Those allowance windows
are distinct from the annual billing term; the backend can derive subcycles from the stable membership anchor.
Immediate upgrade resets that anchor. sub3 does not decide the number of credits, action prices or allowance-reset
frequency for a developer's service.

## Acceptance cases for implementation

- Basic used halfway → full-price Pro purchase: Pro is effective immediately, Basic never becomes active again,
  old allowance expires, new allowance is granted once, purchased credits are unchanged.
- Basic prepaid for a year → monthly Pro: checkout discloses the entire forfeited term; no silent replacement.
- Two upgrade attempts race, or renewal races an upgrade: only a transaction matching current state succeeds.
- The wallet rejects, payment reverts, or the proof is pending: old membership remains usable until replacement
  is confirmed; unavailable verification must not issue speculative allowance.
- Retry, reload, lost callback and delayed callback: one payment, one new-cycle grant, latest membership wins.
- A gift payer tries to replace another user's plan: reject without changing that user's membership.
- Pro → lower tier: no immediate replacement; purchase after expiry. Lifetime rights cannot be replaced.
- Owner edits plan price/period/level: stale checkout fails and paid cycle boundaries stay unchanged.
- The same address/product pays on Arc Testnet: no production membership, allowance or credit is granted.
