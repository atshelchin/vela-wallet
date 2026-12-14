---
title: Install Vela
description: 'Vela is the web wallet: nothing to install, no app store. What your device needs, how dApps connect, and the optional SignThis extension.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Install Vela

There is nothing to install. Vela is the web wallet at
[wallet.getvela.app](https://wallet.getvela.app/): open it in any recent browser,
create a wallet or sign in, and it is there. It is free. Your account list is kept
in this browser; on another device you simply sign in again with one of your keys.

Vela is in no app store, and there are no phone or desktop apps and no browser
extension of Vela's own. That is deliberate: an app store must never be a
precondition for reaching your assets. A listing can be delayed, changed or
removed by someone who is neither you nor us. On a phone, use the web wallet in
your browser.

<a href="https://wallet.getvela.app/" target="_blank" rel="noopener" style="display:inline-block;margin:4px 0 8px;padding:11px 22px;border-radius:10px;background:#e8572a;color:#fff;font-weight:600;text-decoration:none;">Open the web wallet →</a>

<span id="extension"></span>

**Optional: SignThis's extension.** Every signature is confirmed in SignThis, a
signing page that is not part of the wallet. It also comes as a Chrome extension
of its own, fixed when you install it, which signs with your `getvela.app` passkey
even when getvela.app does not answer. You don't need it. If you want it:
[the SignThis extension](/docs/signthis-extension). If you installed Vela's own
extension before, it is retired: [what to do](/docs/vela-extension).

## Verify what you downloaded

There is one download, and it is optional: SignThis's extension. Every release on
the [GitHub releases page](https://github.com/atshelchin/vela-wallet/releases)
carries a `SHA256SUMS` file. A checksum tells you that two files are identical. It
cannot tell you who made the file — and the list of checksums sits on the same
page as the download. So every file we attach to a release is also **attested**:
the release workflow signs a statement naming the file, the commit and the run,
and GitHub keeps it. Checking it takes one command with the
[GitHub CLI](https://cli.github.com) (sign in once with `gh auth login`; the
check is free):

```bash
gh attestation verify signthis-extension-<H>.zip --repo atshelchin/vela-wallet
```

Releases up to 0.9.12 were published while the repository was named
`mondaylabsltd/vela-wallet`; their attestations carry that name, so check them with
`--repo mondaylabsltd/vela-wallet`.

It prints who built the file and from which commit, or it fails. Nothing on your
machine has to trust us for that answer: the signature is GitHub's, made when the
release is published, and it cannot be produced by someone who merely re-uploads
a file somewhere. You can also build the extension yourself and compare: the build
is reproducible.

## Using Vela with dApps

<span id="dapps"></span>

A site that supports **Vela Connect** opens the web wallet at wallet.getvela.app
in a window (or sends you there and back), and you approve there, with nothing
installed. Vela has no browser of its own inside the wallet, no browser extension
and no WalletConnect. Every request a dApp makes is decoded and shown to you
before you sign — see [clear signing](/docs/clear-signing).

## What your device needs

Vela signs with **passkeys**, which nearly every device from the last few years
supports:

| Device            | Supported                                                         |
| ----------------- | ----------------------------------------------------------------- |
| iPhone, iPad, Mac | iOS / iPadOS 16+, macOS with a recent Safari or Chrome            |
| Android           | A recent Android with Google Play services, or a USB security key |
| Windows           | Windows Hello with Chrome or Edge, or a security key              |
| Linux             | A security key, or a phone nearby (scan the QR code)              |

The table is about the device you sign on, not about apps: on a phone or tablet,
use the web wallet in its browser. If your device can't hold a passkey itself, use
another phone or a hardware security key. [Signers & security keys](/docs/signers) lists which kinds of key
the web wallet supports.

## The only official addresses

- **getvela.app** — this site
- **wallet.getvela.app** — the web wallet
- **signthis.getvela.app** — SignThis, where you confirm
- **github.com/atshelchin/vela-wallet** — the code and release packages

<Callout type="warning" title="Check before you install">
If anything sends you elsewhere to "install Vela" or to "verify your wallet",
stop — and that includes an app store: Vela is listed in none, so a "Vela" app
there is not ours. Vela never asks for a seed phrase — it doesn't have one.
</Callout>

Next: [create your wallet](/docs/create-wallet).
