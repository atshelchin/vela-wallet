---
title: Install Vela
description: 'The two ways to run Vela — the web wallet and the browser extension — how to install and update the extension, and what your device needs. No app store.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Install Vela

Vela comes two ways, and both open the same address with the same keys. Pick by
what you need, or use both. Both are free.

|                       | What it is                                                              | How you get it                              |
| --------------------- | ----------------------------------------------------------------------- | ------------------------------------------- |
| **Web**               | [wallet.getvela.app](https://wallet.getvela.app/) in any recent browser | Open it — nothing to install                |
| **Browser extension** | The wallet in your toolbar; connects to dApps                           | Download from Get Vela and load it yourself |

Vela is in no app store, and there are no phone or desktop apps. That is
deliberate: an app store must never be a precondition for reaching your assets. A
listing can be delayed, changed or removed by someone who is neither you nor us;
the web wallet, or an extension you downloaded from this site, cannot be taken
away like that. On a phone, use the web wallet in your browser.

<a href="https://wallet.getvela.app/" target="_blank" rel="noopener" style="display:inline-block;margin:4px 0 8px;padding:11px 22px;border-radius:10px;background:#e8572a;color:#fff;font-weight:600;text-decoration:none;">Open the web wallet →</a>

## Web

Nothing to install. Open [wallet.getvela.app](https://wallet.getvela.app/), create
a wallet or sign in, and it is there. Your account list is kept in this browser;
on another device you simply sign in again with one of your keys.

## Browser extension

<span id="extension"></span>

Chromium browsers: Chrome, Edge and Brave (Chrome 122 or later). It puts the wallet
in the toolbar and lets dApps connect to it directly. Vela distributes it itself —
it is not on the Chrome Web Store, and won't be — so you install it by hand, once:

1. Download the extension from [Get Vela](/get-started#extension) and unzip it into
   a folder you will keep. The browser runs the extension from that folder, so
   don't delete it.
2. Open `chrome://extensions` (`edge://extensions` in Edge, `brave://extensions` in
   Brave) and turn on **Developer mode**.
3. Click **Load unpacked** and choose that folder.

**Updating.** The extension checks Vela's release list and tells you when a new
version is out; it never downloads or installs anything by itself. To update:

1. Download the new zip and unzip it into the same folder, replacing what is there.
2. On `chrome://extensions`, press the reload button on Vela's card.

The package carries a fixed key, so the extension keeps its ID across updates and
your wallet and connected sites stay as they were. Don't remove the extension to
update it: removing an extension deletes what it stored in this browser, and you
would have to add your wallet again.

<Callout type="info" title="The developer-mode warning is expected">
Chrome may warn you about extensions in developer mode — on the extensions page,
and sometimes when it starts. That is what Chrome says about any extension that was
not installed from its store. You can dismiss it. Check that the folder you loaded
came from getvela.app or the GitHub releases page (see
<a href="#verify-what-you-downloaded">verify what you downloaded</a>).
</Callout>

It is the same wallet: extension and web wallet use the same `getvela.app`
passkeys, so the same keys open the same address.

## Verify what you downloaded

Every release on the
[GitHub releases page](https://github.com/atshelchin/vela-wallet/releases)
carries a `SHA256SUMS` file. A checksum tells you that two files are identical. It cannot tell you who made
the file — and the list of checksums sits on the same page as the download. So
every file we attach to a release, the extension's zip included, is also
**attested**: the release workflow
signs a statement naming the file, the commit and the run, and GitHub keeps it.
Checking it takes one command with the
[GitHub CLI](https://cli.github.com) (sign in once with `gh auth login`; the
check is free):

```bash
gh attestation verify vela-wallet-extension-X.Y.Z.zip --repo atshelchin/vela-wallet
```

Releases up to 0.9.12 were published while the repository was named
`mondaylabsltd/vela-wallet`; their attestations carry that name, so check them with
`--repo mondaylabsltd/vela-wallet`.

It prints who built the file and from which commit, or it fails. Nothing on your
machine has to trust us for that answer: the signature is GitHub's, made when the
release is published, and it cannot be produced by someone who merely re-uploads
a file somewhere.

Packages published before this was turned on carry their checksums only.

## Using Vela with dApps

<span id="dapps"></span>

dApps connect to Vela the way they connect to any browser wallet (EIP-1193 and
EIP-6963):

- in a desktop browser, through the **Vela browser extension**;
- on a site that supports **Vela Connect**, through the web wallet: the site opens
  wallet.getvela.app in a window and you approve there, with nothing installed.

Vela has no browser of its own inside the wallet, and there is no WalletConnect. Every request a dApp makes is decoded and shown to you before you
sign — see [clear signing](/docs/clear-signing).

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
the web wallet and the extension support.

## The only official addresses

- **getvela.app** — this site, and the extension's download
- **wallet.getvela.app** — the web wallet
- **github.com/atshelchin/vela-wallet** — the code and release packages

<Callout type="warning" title="Check before you install">
If anything sends you elsewhere to "install Vela" or to "verify your wallet",
stop — and that includes an app store: Vela is listed in none, so a "Vela" app
there is not ours. Vela never asks for a seed phrase — it doesn't have one.
</Callout>

Next: [create your wallet](/docs/create-wallet).
