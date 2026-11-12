# Create products directly from an agent

A product is created with a contract transaction. The dashboard is optional. Start with
`node/product.local.json`; it covers Basic/Pro recurring membership and a repeatable credit pack.

```sh
cd examples/node
npm ci
# Validate, simulate and print the product ID + transaction. No key or signature needed.
node create-product.mjs product.local.json
# Explicitly submit to the local stack's unlocked test account.
node create-product.mjs product.local.json --send
```

Start the local stack first with `cd website && npm run dev`. The local example's creator and payout are Anvil's
first account. Change payout if you want receipts delivered to another wallet. No browser or phone is needed.

For Arc Testnet or Mainnet, copy the JSON, select `environment: "sandbox"` / `"production"`, and use chain ID
5042002 / 5042. Set the actual creator and payout. Set `api` if you use a custom trusted deployment. The API must
advertise `memberships` / `creditPacks` for the features used; an old contract cannot gain them through a flag.

The default command prints `transaction: { from, to, data, value, chainId }` after a successful simulation. An
agent can pass these fields to your approved wallet/signing tool as an `eth_sendTransaction` request. Never infer
broadcast approval from a successful simulation. For the CLI's `--send` path outside local development, configure
`SUB3_RPC_URL` and `SUB3_PRIVATE_KEY` through your protected environment. Do not put private keys into JSON, command
arguments, agent prompts or source control. The command checks the signer and chain before broadcasting.

## JSON fields

| Field | Meaning |
|---|---|
| `creator` | The actual sender; owns the new product |
| `payout` | Receives customer payments after the fee; can differ from creator |
| `salt` | Stable identifier for this product; text is hashed, bytes32 can be supplied directly |
| `mode` | `membership` gives one effective recurring tier per user; `independent` supports lifetime/standalone plans |
| `plans[].key` | Stable plan key, hashed to bytes32; unique within the product |
| `plans[].name` | Display name, at most 64 UTF-8 bytes |
| `plans[].price` | Decimal USDC string, at least `"0.10"`; up to 6 decimals |
| `plans[].period` | Subscription billing duration in seconds, e.g. 2592000 for 30 days |
| `plans[].level` | Membership upgrade rank: Basic 1 → Pro 2. Equal levels change after expiry. Price is not rank. |
| `plans[].credits` | Credit-pack units, as an integer string. No subscription allowance is configured on chain. |

A higher level enables the agreed full-price immediate upgrade. A separate purchased-credit balance survives
upgrades. The business backend defines subscription allowances and spending costs; see the hybrid demo.

Product ID is `keccak256(abi.encode(creator, saltBytes32))`. The same creator/salt on another contract produces the
same ID but does not migrate rights or balances. The command refuses to overwrite an existing product. Reuse its
ID for subsequent integration; choose a new salt only for a different product. The creator needs network gas.

## Raw contract calls

The builder in `node/product.mjs` produces the ABI and arguments without network I/O:

```js
import { buildProduct, productAbi } from './product.mjs';
const built = buildProduct(config);
// built.productId, built.functionName, built.args, built.data
// Use walletClient.writeContract({ address: trustedContract, abi: productAbi,
//   functionName: built.functionName, args: built.args, account, chain: null }).
```

It selects `createMembershipProduct(salt,payout,name,plans,credits,tiers)` for membership products,
`createProductWithCredits(salt,payout,name,plans,credits)` for independent plans with packs, or
`createProduct(salt,payout,name,plans)` for ordinary/lifetime plans. Every array follows the same plan order;
recurring plans have credits 0, packs have period/tier 0. Lifetime cannot be mixed into a membership product.
