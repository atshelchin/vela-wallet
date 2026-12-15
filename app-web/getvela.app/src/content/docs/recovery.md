---
title: Recovery & sign-in
description: 'How you get back into your wallet on a new device with its address and any one of its current keys, where its keys are read from, and the honest limits of recovery without a seed phrase.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Recovery & sign-in

Without a seed phrase, recovery rests on two things: **a key you still have**,
and **a public record of which keys belong to your wallet** — your wallet's own
Safe on Ethereum.

## Where your keys are recorded

Your wallet's address is computed from all the keys you create it with and the
signatures it needs. The record of those keys is the wallet itself: **saving it
to Ethereum** (its first transaction there) deploys its Safe, and the deployment
stores each key's public key as the Safe's owner configuration, with the
signatures needed. A later change of keys is made on Ethereum first, so Ethereum
always holds the wallet's current keys. Only those keys can change the record,
and anyone can read it. (What is public is listed on [create your wallet](/docs/create-wallet#what-is-public).)
No Vela service holds a copy, and nothing is written anywhere when you create
the wallet: until it is saved to Ethereum, the keys exist only in your passkeys
and on the device that made them.

## Signing in on a new device

1. Open Vela and choose **Add a wallet**.
2. Enter your **wallet's address**.
3. Vela reads that Safe from Ethereum through public RPC nodes: its current
   owners and the signatures it needs, then each key's public key. It checks that
   the Safe is set up the way Vela sets one up.
4. Use **any one** of its current keys: a passkey that synced to this device, a
   phone nearby (scan the QR code), or your security key. For a getvela.app
   wallet this happens in SignThis, which opens in a window. The signature must
   verify against one of the keys Ethereum holds now, and then the wallet is
   added. A key that was removed can no longer sign in.

Signing in takes one key, whatever the signatures needed; sending then takes as
many as the wallet requires.

Each check that fails stops the sign-in and says why: an address with no Safe
behind it, a Safe not set up the way Vela sets one up, or a passkey that isn't
one of the wallet's current keys. If no node answers, you can try again.

You can also choose **Sign in** and use the passkey first. If that passkey made
a wallet before December 2026, Vela finds it with no address ([below](#wallets-created-before-december-2026));
otherwise it asks for the address and finishes with the same signature. Account lists aren't synced between devices;
signing in rebuilds them.

<Callout type="warning" title="Save a multi-key wallet to Ethereum before you need it">
A wallet with a <strong>single key</strong> can be added to a new device before
it is saved to Ethereum: one signature from that key recovers its public key, and
the address you entered confirms it. A wallet with <strong>several keys</strong>
needs every one of its passkeys there, used one after another, because one key
can't tell Vela what the others were; Vela tries one signature needed first,
then two, and so on. Once it is saved to Ethereum, any one current key is
enough. Vela warns you before you sign out of a device holding a wallet that
isn't saved yet.
</Callout>

## Wallets created before December 2026

Older wallets were recorded in a public **registry contract** on Gnosis Chain
when they were created, and they still need no address on a new device: when you
sign in with a passkey this device doesn't know, Vela first looks that
passkey's key up in the contract directly — no Vela service in between — and
keeps only a wallet whose recorded keys compute to its address. If the passkey
belongs to several wallets, you choose one from a list. The same check runs when
you enter an address and Ethereum holds no Safe there. Once such a wallet is
saved to Ethereum, its current keys there decide, as above. Nothing new is
written to the registry.

## The honest limits

<Callout type="warning" title="A lost key is lost">
If fewer of your wallet's keys remain than the signatures it needs — with one
needed, that means every key is gone: the synced passkeys, the phones, the
security keys — nobody can recover the wallet: not Vela, not Apple or Google, not
anyone. There is no seed phrase, no support reset and no back door.
</Callout>

What makes that unlikely is having more than one way in:

- **Keep passkey sync on** if you use this device's passkey. It's what carries
  the key to a new phone or computer.
- **Secure the account behind it.** Whoever controls your Apple or Google account
  may be able to use a synced passkey; give it a strong password and its own
  recovery options.
- **Have more than one key**, for example your phone's passkey and a hardware
  security key kept somewhere safe. Add them when you create the wallet, or in
  **Settings → Keys** once it is saved to Ethereum ([how](/docs/signers)).
- **Choose the signatures needed** so that you can still reach that many keys
  after losing a device. With one needed, any single key signs on its own; if one
  is ever compromised, remove it and update every network you use
  ([what to do](/docs/signers)).

## What Vela can and cannot do

- **Can:** keep the relay running, so your transactions, including the one that
  saves your wallet to Ethereum, are submitted.
- **Cannot:** move your funds or freeze your wallet by itself, add or remove your
  keys, or recover a key you have lost. Vela holds no key and no role on your Safe; it
  does write and serve the software that asks your keys to sign.

Next: [clear signing](/docs/clear-signing).
