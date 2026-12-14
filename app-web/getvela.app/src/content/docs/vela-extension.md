---
title: The retired Vela extension
description: 'Vela no longer has a browser extension. If you installed it, use the web wallet and sign in with the same passkey: the same keys open the same wallet.'
---

# The retired Vela extension

Vela used to come as a Chrome extension that you downloaded from this site. It is
retired: Vela is the web wallet at [wallet.getvela.app](https://wallet.getvela.app/),
and there will be no new version of the extension.

## If you installed it

Use [wallet.getvela.app](https://wallet.getvela.app/) and **sign in with the same
passkey**. The extension and the web wallet used the same `getvela.app` passkeys,
so the same keys open the same wallet, at the same address, with everything that
is on chain.

What the extension kept only in your browser — its list of wallets, your activity
and the sites you connected — is not copied over. Nothing of it is needed: you add
a wallet again by signing in with its passkey (or by its address), and a dApp asks
to connect again through Vela Connect.

You can then remove the extension on `chrome://extensions`.

**A wallet made under a domain of your own.** The extension could create a wallet
whose passkeys belong to a domain you control instead of `getvela.app`. The web
wallet signs for such a wallet only through a SignThis deployment on that domain:
deploy SignThis there ([SignThis, and running your own](/docs/clear-signing-self-host))
and add it in **Settings → Service endpoints → Signing** before you remove the
extension.

## Where signing happens now

Every transaction and message is confirmed in SignThis — its web page, or, if you
want the signing page installed in your browser, [SignThis's own
extension](/docs/signthis-extension). dApps connect to the wallet through Vela
Connect.
