---
title: 'Why Vela has no dApp browser'
description: 'Vela already runs inside your browser, so it has no browser of its own. dApps reach it through the Vela extension or, where a site supports it, Vela Connect.'
facts:
  - 'Web wallet tabs | Wallet, Settings'
  - 'Any dApp, desktop browser | The Vela extension'
  - 'Sites with Vela Connect | Open the web wallet in a window'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - app-web/vela-wallet/src/lib/wallet/destinations.ts
  - app-web/vela-wallet/src/lib/dapp/area.ts
  - app-web/vela-wallet/src/lib/connect/protocol.ts
  - docs/vela-connect/PROTOCOL.md
  - rust/crates/vela-core/provider/inpage.js
  - docs/ARCHITECTURE.md
docs: install
related:
  - dapps/metamask-flag
draft: true
---

Vela comes in two forms: the web wallet at wallet.getvela.app and the Vela browser extension, both
built from the same app. Each of them already runs inside your browser, so neither has a browser of
its own. The web wallet shows two tabs, Wallet and Settings.

A page can't add its own script to a page from another site. That is why the web wallet can't give
an ordinary dApp a wallet to talk to by itself. There are two ways for a dApp to reach Vela.

## The browser extension

The extension puts Vela's provider into the pages you open, so dApps connect through EIP-1193 and
EIP-6963 as they would to any browser wallet. It uses the same `getvela.app` passkeys as the web
wallet, so the same keys open the same address.

The extension isn't on the Chrome Web Store. You download it from getvela.app and load it unpacked,
in Chrome, Edge or Brave.

## Vela Connect

A site that supports Vela Connect opens the web wallet itself, in a popup or by a redirect to
`wallet.getvela.app/dapp`, and sends its request there. The request is shown in the web wallet and
confirmed in SignThis, as every web wallet signature is, and nothing is installed. The site's connection is kept in the web wallet's own storage, so it outlasts
that window and can be revoked in Settings.

Vela Connect is a protocol a site has to adopt. For a dApp that hasn't, use the extension.
