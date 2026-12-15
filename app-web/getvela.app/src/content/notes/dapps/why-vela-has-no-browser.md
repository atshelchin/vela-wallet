---
title: 'Why Vela has no dApp browser'
description: 'Vela already runs inside your browser, so it has no browser of its own and no extension. dApps reach it through Vela Connect.'
facts:
  - 'Web wallet tabs | Wallet, Settings'
  - 'Sites with Vela Connect | Open the web wallet in a window'
  - 'Browser extension | None (retired December 2026)'
checked: '2026-12-14'
commit: '9029ef5e9'
sources:
  - app-web/vela-wallet/src/lib/wallet/destinations.ts
  - app-web/vela-wallet/src/lib/dapp/area.ts
  - app-web/vela-wallet/src/lib/connect/protocol.ts
  - docs/vela-connect/PROTOCOL.md
  - docs/ARCHITECTURE.md
docs: install
draft: true
---

Vela is the web wallet at wallet.getvela.app. It already runs inside your browser, so it has no
browser of its own. It shows two tabs, Wallet and Settings.

A page can't add its own script to a page from another site. That is why the web wallet can't give
an ordinary dApp a wallet to talk to by itself. A dApp reaches Vela through Vela Connect.

## Vela Connect

A site that supports Vela Connect opens the web wallet itself, in a popup or by a redirect to
`wallet.getvela.app/dapp`, and sends its request there. The request is shown in the web wallet and
confirmed in SignThis, as every web wallet signature is, and nothing is installed. The site's
connection is kept in the web wallet's own storage, so it outlasts that window and can be revoked
in Settings → Device storage.

Vela Connect is a protocol a site has to adopt. Vela used to have a browser extension that put a
provider into every page; it was retired in December 2026.
