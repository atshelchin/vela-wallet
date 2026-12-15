# sub3 — security overview

> Supporting document for the Circle Developer Grant application. Status as of v2.0.0 (2026-11-12). sub3 has not had
> an independent audit yet; one is part of milestone M4.

## Design properties

| Property | How |
|---|---|
| Non-custodial | Each payment moves USDC from the payer to the merchant's `payTo` and to the treasury inside the same transaction; the contract's balance is always zero (an invariant below checks it) |
| No admin | No owner, no upgrade path, no pause. `initialize(token)` can be called once, by the treasury Safe, to set the chain's USDC; after that the treasury only receives fees |
| Price protection | Every purchase carries the price (and, for packs, the credits) the payer saw; a merchant changing the price in between makes the old checkout revert instead of charging the new price |
| Idempotent orders | An order id can be used once per payer, so a retried checkout cannot charge twice |
| Checks-effects-interactions | All state is written and `Paid` emitted before the token transfers; USDC has no transfer callbacks |
| Bounded amounts | Totals are capped to `uint96`; the fee can never exceed the price (minimum price $0.10, fee $0.05 + 1%) |
| No unbounded loops in writes | Lists are paged in views only; statistics counters wrap instead of reverting, so they can never block a payment |
| Same address everywhere | CREATE2 with a fixed salt; the treasury is a 2-of-3 Safe recreated at the same address on each chain |

## Testing

- **56 Foundry tests** (merchants, products, every item kind, renewals, upgrades, gifts, packs, deployment on each
  network, gas).
- **Fuzzing** on every test with inputs; run in CI at 2,000 runs and verified at 20,000.
- **4 invariants**, run at 256 × 64 in CI and verified at 2,000 runs × depth 128 (256,000 calls):
  - `invariant_contractHoldsNothing` — the contract never keeps USDC;
  - `invariant_everyUnitPaidReachesPayeeOrTreasury` — every unit paid in arrives at a merchant or the treasury;
  - `invariant_statisticsMatchBalancesAtEveryLevel` — global, merchant, product and item statistics reconcile with
    the balances;
  - `invariant_membershipsOnlyMoveForward` — a membership's end and generation never go backwards.
- **Coverage of `Sub3Checkout.sol`**: 100% of lines and functions, 99.7% of statements, 98.4% of branches
  (`forge coverage --ir-minimum`).
- **Event-sourced reconciliation**: the open indexer rebuilds all statistics from `Paid` events and fails if they
  disagree with the contract's own counters.

## Static analysis (Slither)

8 results, all reviewed; none is a vulnerability.

| Severity (Slither) | Detector | Count | Assessment |
|---|---|---|---|
| Medium | divide-before-multiply | 1 | `billed = units - 2 * (units / 12)` in `_total` is the intended "12 months billed as 10" rule; integer division is the specification |
| Medium | incorrect-equality | 2 | `createdAt == 0` in `_sellable` and `onlyProductOwner` is an existence check on a timestamp that is never zero once set |
| Low | timestamp | 4 | Memberships are time-based by nature; a validator's few seconds of timestamp drift cannot move a month-long period meaningfully |
| Informational | cyclomatic-complexity | 1 | `_setItem` validates every item kind in one place, on purpose |

## Threat model and residual risks

| Risk | Impact | Mitigation |
|---|---|---|
| Logic error in entitlements | A user gets more or less than paid for; funds are not at risk because the contract holds none | Tests and invariants above; independent review (M4); a fix would ship as a new versioned contract |
| Merchant owner key compromised | Attacker redirects the merchant's future payouts | Two-step ownership transfer; guidance to use a Safe as merchant owner; the checkout page shows the payout address before every payment |
| Handle squatting | Someone registers a brand's handle first | $20 registration cost; reserved handles registered early; handles are shown with the merchant's verified domain |
| USDC blocks the treasury or a merchant | Payments to that address revert | Only that merchant (or, for the treasury, new payments) is affected; a new contract version can name a new treasury |
| sub3 API compromised | Forged session tokens for apps that trust sub3's JWKS | Separate keys per environment, rotation by `kid`; apps can verify entitlements from the chain directly |
| RPC outage | Access checks fail temporarily | Multiple endpoints with retries; integrator guidance treats "unknown" as "try again", never as "not paid" |

## Verification links

- Source verified on the Arc explorer (Mainnet): https://explorer.arc.io/address/0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7
- Source verified on the Arc explorer (Testnet): https://explorer.testnet.arc.io/address/0x5F7c7E293F3EaDBc730EF62Cf9B6ee11f2d60dF7
- Specification: https://sub3.dev/spec
