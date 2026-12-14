# contracts

`Sub3Checkout` (v2): merchants with permanent handles, products, and payments for tiers, lifetime items and credit
packs in one 6-decimal stablecoin. No owner, not upgradeable, never holds funds. Rules and the frozen interface:
[docs/INTERFACES.md](../docs/INTERFACES.md) §1. Design notes: [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) §4.

```sh
forge build --sizes          # runtime size must stay under 24,576 bytes
forge test                   # unit, fuzz and invariant tests
forge coverage --ir-minimum  # coverage (via_ir needs --ir-minimum)
forge test --match-contract GasTest --isolate -vv   # gas of typical payments
```

| Test file | Covers |
|---|---|
| `test/Merchants.t.sol` | constructor, registration fee, handle rules, payout/website changes, two-step transfer; products and item rules |
| `test/Purchases.t.sol` | memberships (purchase, renewal, 12-for-10, upgrade, downgrade after expiry, races), lifetime, packs, statistics, receipts |
| `test/Sub3Checkout.invariant.t.sol` | every function with random input: contract holds nothing, money and statistics reconcile, memberships never move backwards |
| `test/DeployNetworks.t.sol` | which chains the deploy script accepts |

## ABI

After any change to the contract's interface:

```sh
forge inspect Sub3Checkout abi --json > ../interfaces/abi/Sub3Checkout.v2.json
```

CI fails when the two differ. Server, website and examples read the ABI only from that file.

## Deploy

```sh
forge script script/Deploy.s.sol --rpc-url arc --broadcast --private-key $DEPLOYER_KEY
```

The contract is created through the deterministic CREATE2 factory with salt `keccak256("sub3.checkout.v2")`, so its
address depends only on the code, the token and the treasury; any account can deploy it. Record the result in
`deployments/<chainId>.json`, set `NETWORK.contract` in `server/wrangler.toml`, then run
`node scripts/check-interfaces.mjs`. A new contract version takes a new salt (`sub3.checkout.v3`).
