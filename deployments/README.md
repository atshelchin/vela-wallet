# deployments

One file per public chain: where `Sub3Checkout` lives and which API and site serve it. `address: null` means the
current ABI version is not deployed there yet. `server/wrangler.toml` (`NETWORK`) must agree with these files;
`node scripts/check-interfaces.mjs` checks it in CI. Never edit an entry for a deployed version except to fill it in.

| File | Environment |
|---|---|
| `5042.json` | production (Arc Mainnet) |
| `5042002.json` | sandbox (Arc Testnet) |
| `local.json` | local development (Arc Testnet; its own contract with an EOA treasury, read by `website/scripts/dev.mjs`) |

The previous contract on Arc Testnet (`0xCC327d39B93510595acdcf32a17e4ec6cb61A418`, pre-v2 ABI, 2026-10-27) is retired;
its broadcast record stays in `contracts/broadcast/`.
