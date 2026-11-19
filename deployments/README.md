# deployments

One file per public chain: where `Sub3Checkout` lives and which API and site serve it. `address: null` means the
current ABI version is not deployed there yet. `server/wrangler.toml` (`NETWORK`) must agree with these files;
`node scripts/check-interfaces.mjs` checks it in CI. Never edit an entry for a deployed version except to fill it in.

| File | Environment |
|---|---|
| `5042.json` | production (Arc Mainnet) |
| `5042002.json` | sandbox (Arc Testnet) |
| `local.json` | local development (Arc Testnet; its own contract with an EOA treasury, read by `website/scripts/dev.mjs`) |

`router` is the `Sub3Router` of that contract (`contracts/script/DeployRouter.s.sol`, CREATE2 with `routerSalt`, so
its address is the same on every chain): it buys from `Sub3Checkout` for x402 payments, and the API serves
`/v1/x402/…` exactly where it is set. `null` means x402 purchases are not offered there. `local.json` also names the
account `factories` its relayer may call (a mock one, for the experiment in `tools/x402-experiment`).

`treasury-safe.json` is how the treasury Safe was created: replaying its `createProxyWithNonce` call on another chain
creates the same Safe at the same address. `tools/deployer` does that, deploys the contract and verifies it.

Retired contracts on Arc Testnet (their broadcast records stay in `contracts/broadcast/`):
- `0xCC327d39B93510595acdcf32a17e4ec6cb61A418`, pre-v2 ABI, 2026-10-27.
- `0xaBc3a2898E289679300e4112cf357Ff215b3ba32`, v2 with a test EOA treasury and the salt `sub3.checkout.v2.sandbox`,
  2026-11-12. Replaced the same day by the canonical address, the one every chain has.
