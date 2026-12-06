## Installing

This is the browser extension as a `.zip`, for Chrome, Edge, Brave and other Chromium browsers. Vela distributes it itself — it is not on the Chrome Web Store, because no store should stand between a person and their assets — so it is installed by hand (the same steps are on https://getvela.app/get-started#extension):

1. Unzip `vela-wallet-extension-<version>.zip` into a folder you will keep — the browser loads the extension _from_ that folder, so deleting it removes the extension.
2. Open `chrome://extensions` (`edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder.

The browser may warn you at startup that a developer-mode extension is running; that is expected for an extension installed this way, outside a store.

To update: the extension tells you when a newer version is published (it reads getvela.app's release feed; it never installs anything itself). Download the new zip, replace the folder's contents with it, and press the reload arrow on the extension's card in `chrome://extensions`. The extension keeps its id, so your settings stay.

Your wallet is not in the extension: it is the passkey you sign in with. The extension signs in to the same wallet as the web wallet at wallet.getvela.app.

The `SHA256SUMS` file on this release lists the checksum of the zip along with every other package here. The zip also carries build provenance — the run that built it signed for it, and you can check where it came from:

```
gh attestation verify vela-wallet-extension-<version>.zip --repo mondaylabsltd/vela-wallet
```

---
