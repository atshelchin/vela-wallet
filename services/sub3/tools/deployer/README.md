# sub3 deployer

A page on your own machine that deploys `Sub3Checkout` from a browser wallet (EIP-6963), sets its stablecoin through the
treasury Safe and verifies the source on Blockscout. It deploys exactly what `contracts/` compiles to in this checkout,
with the salt and treasury of `contracts/script/Deploy.s.sol`, so the address is the same on every chain.

```sh
cd tools/deployer
npm install
npm start          # forge build, bundle, serve on http://127.0.0.1:4317
```

Pick the network, connect a wallet, and follow the steps; each one is read back from the chain:

1. **Treasury Safe**: if the Safe is not on this chain yet, any account replays its creation call
   (`deployments/treasury-safe.json`) and gets the same address and owners.
2. **Deploy**: the init code goes to the CREATE2 factory `0x4e59…956C`. Any account can send it.
3. **Initialize**: `initialize(stablecoin)` must come from the Safe. Connect one owner and Approve (`approveHash`), then
   connect a second owner and Execute. A wallet that acts as the Safe itself calls it directly. The calldata is also
   shown for the Safe app.
4. **Verify**: posts the standard JSON input to the explorer's Blockscout API. If the explorer refuses the page
   (a bot check), the step lists what to enter on the explorer's own verification page and the file to upload.
5. **Record**: the `deployments/<chainId>.json` entry to commit; `server/wrangler.toml` NETWORK.contract then gets
   the same address (`node scripts/check-interfaces.mjs`).

Run it on Arc Testnet first. To rehearse Arc Mainnet without spending anything, start a fork
(`anvil --fork-url https://rpc.mainnet.arc.io --port 8566 --auto-impersonate`), point a wallet at it and open
`http://127.0.0.1:4317/?fork=http://127.0.0.1:8566`.

The page refuses to deploy against a Safe whose owners or threshold differ from `deployments/treasury-safe.json`, and
warns when the contract has uncommitted changes. `npm test` covers the CREATE2, Safe and verification helpers.
