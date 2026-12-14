---
title: SignThis, and running your own
description: Where Vela asks you to confirm a transaction or a message, how each SignThis page is checked before it opens, and how to point Vela at your own deployment.
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# SignThis, and running your own

Vela decodes every transaction before you approve it, but that decoding is done
by the same app that built the transaction. If the app, or the server it comes
from, is tampered with, it can show you one thing and sign another. That is
what happened to [Bybit](/docs/bybit-attack).

So Vela asks you to confirm in **SignThis**: an independent single-page signer
that reads the request itself, shows every part, and signs only what it
showed. Its bytes are checked before every signature.

<Callout type="info" title="Last verified December 2026">
Spec 111 B18. The older Trusted Signer page (sign.getvela.app) is retired; the
full threat model is <a href="https://github.com/atshelchin/vela-wallet/blob/main/docs/SECURITY-MODEL.md">SECURITY-MODEL.md</a>.
</Callout>

## Where you confirm

- **The web wallet confirms only in SignThis.** Its code is served fresh on every
  visit, so it is never the place you confirm.
- **SignThis comes two ways:** its web page, or its own Chrome extension, which
  is installed on your computer rather than served each time, and signs for
  getvela.app without that domain ([the SignThis extension](/docs/signthis-extension)).
  The extension is a choice per wallet, for getvela.app wallets.

## How a SignThis page is checked

SignThis is one build: every deployment of a release serves the same files.
Before Vela opens a SignThis page it downloads the page from the release
address, `https://<host>/b/<version>/sign.html`, computes its SHA-256, and opens
it only if the hash is a release this version of Vela lists. Vela then accepts
an answer only from that host and that release. A deployment whose page is
anything else is refused with the reason, and never opened. Your own deployment
is checked exactly the same way.

## Which SignThis can sign for your wallet

A passkey belongs to one domain. A SignThis page can use the passkeys of the
domain its host is under — `signthis.getvela.app` signs for getvela.app wallets.
A wallet whose passkeys belong to your own domain needs a SignThis deployment
on that domain.

## Run your own

1. Deploy an official SignThis release on a host you control (SignThis's own
   DEPLOY.md says how; serve the files unchanged, at their exact paths).
2. In Vela, open **Settings → Service endpoints → Signing** and add its
   address, for example `https://signthis.example.com`.
3. Make it the default if you want Vela to use it first. Vela uses the default
   when it can sign for the wallet, else the first one that can.

Every row says whether it was verified and whether it can sign for the wallet
you are in. Vela's own deployment stays in the list and cannot be removed.

## Explanations

Explaining a request is SignThis's job: it can link out to **Elume**, which
explains what a request does before you sign. Vela itself never calls Elume, and
has no setting for it.

## What this does not protect against

- The check and the page you see are two downloads from the same host. A host
  that serves the checked page to the check and a different one to the window
  is not caught. SignThis's own browser extension is not exposed to this.
- A browser extension you allowed on the SignThis host can change the page.
- Whoever controls a passkey's domain can put up a page that asks it to sign.
  For a high-value wallet, use a domain you control.
