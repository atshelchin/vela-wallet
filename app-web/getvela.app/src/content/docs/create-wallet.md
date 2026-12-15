---
title: Create your wallet
description: 'Create a Vela wallet with one to seven keys — what each step does, how many signatures it needs, when keys can change, what becomes public, and what your wallet actually is.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Create your wallet

Creating a wallet takes a minute or two. Open the web wallet at
[wallet.getvela.app](https://wallet.getvela.app/) and choose **Create Wallet**.

## Steps

1. **Name your wallet.** The name helps you recognise it. It is kept in your
   passkeys and on your devices, not written on-chain.
2. **Confirm what happens.** You tick that your public keys are written to
   Ethereum when the wallet is saved there (public and permanent), that your
   private keys stay in your devices or security keys, and that you agree to the
   [terms](/terms) and [privacy policy](/privacy).
3. **Create your first key.** Choose how: **this device** (Face ID, Touch ID,
   fingerprint, Windows Hello), **a phone or tablet** (scan a QR code and create
   it there, where your browser offers it), or a **USB security key**. A
   getvela.app passkey is created in [SignThis](/docs/clear-signing-self-host),
   which opens in a window when you press the button. Your device creates the
   passkey and then signs once with it, so Vela knows the key really works before
   going on.
4. **Add more keys, if you want.** Up to seven in total, of any kind. If your
   only key isn't synced anywhere — a security key, or Windows Hello — Vela asks
   for a second one, because a single unsynced key is one lost device away from a
   lost wallet.
5. **Choose the signatures needed.** With two or more keys, **Signatures needed**
   sets how many of them must approve everything the wallet signs: 1 by default,
   at most the number of keys. With 1, any one key signs on its own. With more,
   the wallet asks for one key at a time in SignThis and shows how many have
   signed; for a key on another device, you copy the request into SignThis there
   and paste its answer back. Such a transaction stays valid for up to a day, with its
   deadline shown, instead of 30 minutes.
6. **Create.** Vela computes your wallet's address from the keys and the
   signatures needed, saves the wallet on this device and opens it. Nothing is
   sent anywhere yet.
7. **Save it to Ethereum.** Until then the wallet's address setup is stored
   only in this browser: if this browser's data is cleared first, the wallet may
   not be recoverable. Receive on Ethereum only until then; the only thing it can
   send is the transaction that saves it. Home shows a **Save this wallet to
   Ethereum** card; once the wallet's Ethereum balance covers the fee, **Save to
   Ethereum** opens an ordinary send (the fee is on its confirm screen) that
   deploys your Safe on Ethereum and records every key there. Any first send you
   make on Ethereum saves it just the same. After this it can be found from any
   device and network.

<Callout type="warning" title="Keys change only after the save">
Your address is computed from the keys and the signatures needed, so until the
wallet is saved to Ethereum they stay as you created them. After that,
**Settings → Keys** can add, remove or replace a key, or change the signatures
needed — on Ethereum first, then on each other network you use. The address
stays the same. [Signers & security keys](/docs/signers) explains how, and how
to choose.
</Callout>

## What your wallet is

Your wallet is a **Safe smart account** — a contract, not a plain account with one
private key. Your keys are its owners, and as many of them as the signatures
needed — one by default — authorize a transaction.
[The account contract](/docs/account-contract) lists every contract involved.

The address is **the same on every network**, and it is **counterfactual**: it is
computed before anything is deployed. Until the wallet is saved to Ethereum,
Vela offers it for receiving on Ethereum only. The contract deploys itself the first time you send from a network,
and that first transaction's fee includes the deployment. Ethereum comes first:
every other network builds the deployment from the keys it reads there, so the
wallet sends elsewhere only once it is saved to Ethereum. Creating the wallet
costs you nothing; saving it to Ethereum costs one Ethereum transaction fee, paid
from the wallet's own balance in ETH or a supported stablecoin (USDC, USDT, DAI
or PYUSD).

## What is public

<span id="what-is-public"></span>

Saving your wallet to Ethereum deploys its Safe there, and the deployment is a
permanent public record, readable by anyone and impossible to edit or delete:

- each key's **public key** (never the private key), as the Safe's owner
  configuration;
- the **signatures needed**;
- the **wallet address** and how its Safe was set up.

That is all, and a key added later is recorded the same way. The wallet name,
key labels, credential IDs and authenticator models are not published. Nothing in the record can move your funds; it is what
lets any one of your current keys add the wallet to a new device
([recovery](/docs/recovery)). The [privacy policy](/privacy) has the complete
list. Wallets created before December 2026 also have a record in the public
registry on Gnosis Chain, shown on the [registry page](/registry).

## Next steps

- [Receive your first tokens](/docs/send-and-receive)
- [Understand networks and fees](/docs/networks-and-fees)
- [What to do if you lose a device](/docs/recovery)
