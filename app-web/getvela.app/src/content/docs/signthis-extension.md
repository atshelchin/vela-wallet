---
title: The SignThis extension
description: 'SignThis as a Chrome extension of its own: what it is for, how to install it from a release or from source, and how a Vela wallet uses it. Optional.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# The SignThis extension

Vela asks you to confirm every transaction and message in **SignThis**, a signing
page that is not part of the wallet (see [SignThis](/docs/clear-signing-self-host)).
Most people use its web page, `signthis.getvela.app`, and need nothing else.

SignThis also comes as a **Chrome extension of its own**. It is optional. What it
changes:

- **Fixed when you install it.** The page is in your browser; nothing is served to
  you each time. The wallet still checks it by its hash before every signature, and
  accepts only a version it pins.
- **Your passkey without the domain.** The extension signs with your Vela passkey
  (`signthis.getvela.app`, or `getvela.app` for a wallet created before 15
  December 2026) without asking `getvela.app` for anything. If that domain ever stopped
  answering, the extension would still sign. This is principle 4.5 of the
  [whitepaper](/docs/whitepaper), and what was verified is in its appendix, A.11.

It is SignThis's extension, not Vela's. Vela has no browser extension of its own:
the wallet is the web wallet at [wallet.getvela.app](https://wallet.getvela.app/).

## Install it

Chromium browsers: Chrome, Edge and Brave (version 122 or later). It is not on the
Chrome Web Store, and won't be: a store must never stand between you and your
money. You install it by hand, once.

**1. Get the package — from a release, or from source.**

- **From a release.** Each [Vela release](https://github.com/atshelchin/vela-wallet/releases)
  attaches `signthis-extension-<H>.zip` — named by the first characters of the
  page's hash `H` — built from the release's own commit, with a `SHA256SUMS` file
  and a build attestation. Unzip it into a folder you will
  keep: the browser runs the extension from that folder.
- **From source.** With [Bun](https://bun.sh) 1.4.4, in a copy of the repository:

  ```sh
  cd services/signthis
  bun run build:extension
  ```

  The package is written to `services/signthis/dist/extension`. The build is
  reproducible: it prints the page's hash `H`, the same as the release's.

**2. Load it.** Open `chrome://extensions` (`edge://extensions` in Edge,
`brave://extensions` in Brave), turn on **Developer mode**, choose **Load
unpacked** and pick the folder.

**3. Let it sign for Vela's passkeys.** Click the extension's toolbar icon. Its
page opens and lists the passkey domains it signs for: `getvela.app` (wallets
created before 15 December 2026) and `signthis.getvela.app` (every newer one).
Choose **Allow** for each. Chrome asks to let the extension "read and change your
data" on that domain: that is how Chrome words the permission it requires before
an extension may use a site's passkeys. The extension makes no network request, and
has no script that could read a site.

The extension's ID is `akjipodoldpmankbgdefhiljmfjeemhl` on every install, from
a release or from source: the package carries the public key that fixes it.

<Callout type="info" title="The developer-mode warning is expected">
Chrome may warn you about extensions in developer mode. That is what it says about
any extension not installed from its store; you can dismiss it.
</Callout>

## Use it with your wallet

When the web wallet finds the extension in your browser at a version it accepts, it
offers it once for your wallet. You can also turn it on, or off, in **Settings →
Service endpoints → Signing → Use the SignThis extension for this wallet**. It
applies to Vela wallets. A wallet whose passkeys belong to `getvela.app` (created
before 15 December 2026) signs only here: no web page is asked for those
passkeys. Settings → Keys moves such a wallet to new passkeys.

From then on, when you confirm, the extension's window opens instead of the web
page. Everything else is the same: you check the request there, confirm with your
passkey, and the wallet takes the answer only from the extension's origin.

To update it, put the new version's files in the same folder and press the reload
button on its card in `chrome://extensions`. The wallet tells you if the extension
is a version it does not accept, and uses the web page until it is.
