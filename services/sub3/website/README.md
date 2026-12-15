# sub3.dev

The site: landing page, the agent guide (`src/lib/docs/integration.md`, served as `/llms.txt`), the developer dashboard,
and the hosted pages `/login`, `/checkout` and `/connect`. See the repository's README for running it locally.

- `src/lib/pair/`: the transport, built from `server/pair-wasm` (do not edit; run `server/pair-wasm/build.sh`).
- `src/lib/walletpair/`: WalletPair v2 messages and the reference Wallet, ported from the WalletPair repository.
- `src/lib/bridge/`: `/connect`, the Wallet side, forwarding to the wallet app's injected provider.
- `src/lib/dapp/`: the DApp side used by `/login`, `/checkout` and `/dashboard`.
- `tests/e2e/flow.mjs`: the whole flow in a browser.
