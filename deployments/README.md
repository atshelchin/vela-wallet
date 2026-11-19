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

`sources` lists the networks an x402 purchase can also be paid on: the `Sub3Portal` there
(`contracts/script/DeployPortal.s.sol`, CREATE2 with `portalSalt`), Circle's USDC and the CCTP domain of that
network. `cctp` is this network's own CCTP domain, its MessageTransmitterV2 and Circle's API. A portal belongs to no
router: it carries money to any address on its destination network.

The source of the router and of each portal is verified on Sourcify (https://sourcify.dev, a match of the deployed
bytecode) on all four networks: `forge verify-contract <address> src/Sub3Router.sol:Sub3Router --verifier sourcify
--chain <id> --constructor-args <abi-encoded>`, and the same for `Sub3Portal`. The explorers' own verification APIs
(explorer.arc.io, base.blockscout.com) sit behind a bot check: there the standard JSON input
(`forge verify-contract --show-standard-json-input …`) is uploaded by hand.

`treasury-safe.json` is how the treasury Safe was created: replaying its `createProxyWithNonce` call on another chain
creates the same Safe at the same address. `tools/deployer` does that, deploys the contract and verifies it.

Retired preview contracts of x402 purchases (never on a mainnet; replaced before any release):
- `Sub3Router` `0xea8e5d82BFc72b3a2f4583678C97525beD2d909f` on Arc Testnet, 2026-11-19: tokens sent to the router
  itself made cheaper purchases revert (found in review, `docs/history/2026-11-19-x402-review.md`).
- `Sub3Portal` `0xE4b3296cf6fc5b7d4eCA657A4906B0012CDAd6F8` on Base Sepolia, 2026-11-19: a relay fee its address
  could not receive (blocked by the token, or the zero address) undid the burn, so the money stayed at the deposit
  address with no refund (found in the review before mainnet).
- `Sub3Portal` `0xb9c954883153A00FC6eBF93F6E062Fd847dc8e30` on Base Sepolia, 2026-11-19: had no relay fee, so a
  payment that ended in a refund cost the relayer gas on two networks and its payer nothing.
- `Sub3Portal` `0x58E24bAb3594F196b28e691C6c27d06E913FFC78` and `0x36DA0AF70c41cd0Cf686f80d05e28A698f1af57d` on Base
  Sepolia, 2026-11-19: the first logged no memo with a crossing, so nobody but the payer's client could finish a
  purchase; the second logged one any caller could replace, and allowed CCTP a fixed fee that money added to the
  address could exceed (both found in review).
- `Sub3Router` `0x2f342c607F0D91AACdEf93459C6A8735F80392A6` on Arc Testnet: the first router of the local-development
  contract, with the same defect as the sandbox's.

Retired contracts on Arc Testnet (their broadcast records stay in `contracts/broadcast/`):
- `0xCC327d39B93510595acdcf32a17e4ec6cb61A418`, pre-v2 ABI, 2026-10-27.
- `0xaBc3a2898E289679300e4112cf357Ff215b3ba32`, v2 with a test EOA treasury and the salt `sub3.checkout.v2.sandbox`,
  2026-11-12. Replaced the same day by the canonical address, the one every chain has.
