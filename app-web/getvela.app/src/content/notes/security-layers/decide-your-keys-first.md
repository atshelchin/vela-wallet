---
title: 'Decide your keys before you create the wallet'
nav: 'Decide your keys first'
description: "Choose a Vela wallet's keys, and how many must sign, before you create it. They stay fixed until the wallet is saved to Ethereum."
facts:
  - 'Keys per wallet | 1 to 7'
  - 'Who can sign | Any one key, unless you require more'
  - 'Add or remove keys later | After the save to Ethereum'
checked: '2026-12-15'
commit: '44859dde4'
sources:
  - specs/112-keys-and-threshold/spec.md#L20-L22
  - specs/112-keys-and-threshold/spec.md#L33-L35
  - app-web/getvela.app/src/content/docs/whitepaper.md#L550-L579
docs: signers
related:
  - principles/three-reasons-not-to-use-vela
  - keys/wallet-name-length
order: 1
featured: true
draft: true
---

A wallet can have up to seven keys, and you choose how many of them must sign: one by default, so
any one key signs on its own. The wallet address is calculated from the keys and that number, so
they stay as you created them until the wallet is saved to Ethereum.

After that, Settings → Keys can add, remove or replace a key, or change the number — on Ethereum
first, then on each other network you use. [Signers & security keys](/docs/signers) explains how.

Before you create a wallet, think about these questions.

**What if you lose a device?** A passkey synced through iCloud Keychain, Google Password Manager or
another password manager is still available on your other devices. A key that doesn't sync, such as
a Windows Hello key or a hardware security key, is gone if you lose the device it's on. If your only
key doesn't sync, Vela asks you to add a second one.

**What if you lose your Apple or Google account?** If all your keys sync through one account, losing
that account means losing the keys. A hardware security key stored somewhere safe still works.

**Who else could use each key?** With one signature needed, any one key can sign on its own, so
each extra key is another way into the wallet, including for someone who finds it. Requiring two or
more closes that, but if fewer keys remain than the number required, the wallet can't sign.

## A common setup

- A synced passkey on your phone for everyday signing.
- A hardware security key with a PIN, kept somewhere you'd still have it if you lost both your phone
  and your cloud account.

If you don't want the wallet to depend on an Apple or Google account, create it with two security
keys and keep them in different places.

## If a key is compromised

If a key might be in someone else's hands, remove it in Settings → Keys, then update every network
you use. Until a network is updated, that key may still sign there: where the wallet isn't deployed
yet, the keys it was created with control it, a removed one included. Receive warns you on a network
that isn't updated.
