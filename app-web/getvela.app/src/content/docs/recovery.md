---
title: Recovery & sign-in
description: 'How you get back into your wallet on a new device with its address and any one of your keys, where its keys are read from, and the honest limits of recovery without a seed phrase.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Recovery & sign-in

Without a seed phrase, recovery rests on two things: **a key you still have**,
and **a public record of which keys belong to your wallet** — your wallet's own
Safe on Ethereum.

## Where your keys are recorded

Your wallet's address is computed from all the keys you create it with. The
record of those keys is the wallet itself: **activating** it on Ethereum deploys
its Safe there, and the deployment stores each key's public key as the Safe's
owner configuration. Nobody can edit or delete it, and anyone can read it. (What
is public is listed on [create your wallet](/docs/create-wallet#what-is-public).)
No Vela service holds a copy, and nothing is written anywhere when you create
the wallet: until you activate, the keys exist only in your passkeys and on the
device that made them.

## Signing in on a new device

1. Open Vela and choose to sign in.
2. Enter your **wallet's address**.
3. Vela reads that Safe from Ethereum through public RPC nodes: its owners, then
   each key's public key. It checks that those keys compute to the address you
   entered.
4. Use **any one** of your keys: a passkey that synced to this device, a phone
   nearby (scan the QR code), or your security key. The signature must verify
   against one of the keys Ethereum holds, and then the wallet is added.

Each check that fails stops the sign-in and says why: an address with no Safe
behind it, a Safe whose keys were changed outside Vela, or a passkey that isn't
one of the wallet's keys. If no node answers, you can try again.

You can also choose the passkey first; the app then asks for the address and
finishes with the same signature. Account lists aren't synced between devices;
signing in rebuilds them.

<Callout type="warning" title="Activate a multi-key wallet before you need it">
A wallet with a <strong>single key</strong> can be added to a new device before
it is activated: one signature from that key recovers its public key, and the
address you entered confirms it. A wallet with <strong>several keys</strong>
cannot, because one key can't tell the app what the others were — it must be
activated on Ethereum first, from a device that has it. The app warns you before
you sign out of or erase a device holding such a wallet.
</Callout>

## Wallets created before December 2026

Older wallets were recorded in a public **registry contract** on Gnosis Chain
when they were created. When Ethereum holds no Safe at the address you entered,
the app reads that contract directly — no Vela service in between — and checks
that the recorded keys compute to the address. Nothing new is written to the
registry.

## The honest limits

<Callout type="warning" title="A lost key is lost">
If every key you created the wallet with is gone — the synced passkeys, the
phones, the security keys — nobody can recover the wallet: not Vela, not Apple or
Google, not anyone. There is no seed phrase, no support reset and no back door.
</Callout>

What makes that unlikely is having more than one way in:

- **Keep passkey sync on** if you use this device's passkey. It's what carries
  the key to a new phone or computer.
- **Secure the account behind it.** Whoever controls your Apple or Google account
  may be able to use a synced passkey; give it a strong password and its own
  recovery options.
- **Create the wallet with more than one key**, for example your phone's passkey
  and a hardware security key kept somewhere safe. Keys can only be added when
  you create the wallet ([why](/docs/signers)). Remember that any single key can
  sign on its own — and can't be removed, so if one is ever compromised, move
  your funds to a new wallet ([what to do](/docs/signers)).

## What Vela can and cannot do

- **Can:** keep the relay running, so your transactions, including the activation,
  are submitted.
- **Cannot:** move your funds or freeze your wallet by itself, add or remove keys,
  or recover a key you have lost. Vela holds no key and no role on your Safe; it
  does write and serve the software that asks your keys to sign.

Next: [clear signing](/docs/clear-signing).
