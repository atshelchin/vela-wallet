---
title: Create your wallet
description: 'Create a Vela wallet with one to seven keys — what each step does, why the keys are fixed at creation, what becomes public, and what your wallet actually is.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Create your wallet

Creating a wallet takes a minute or two. Open the web wallet at
[wallet.getvela.app](https://wallet.getvela.app/) — or the browser extension —
and choose **Create Wallet**.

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
   going on. In the extension you can first choose a **domain of your own** for
   the wallet's passkeys; a passkey belongs to its domain for good, and whoever
   controls that domain can ask it to sign.
4. **Add more keys, if you want.** Up to seven in total, of any kind. Any one of
   them will be able to sign on its own. If your only key isn't synced anywhere —
   a security key, or Windows Hello — Vela asks for a second one, because a
   single unsynced key is one lost device away from a lost wallet.
5. **Create.** Vela computes your wallet's address from the full set of keys,
   saves the wallet on this device and opens it. Nothing is sent anywhere yet.
6. **Save it to Ethereum.** Until then the wallet's address setup is stored
   only in this browser: if this browser's data is cleared first, the wallet may
   not be recoverable. Receive on Ethereum only until then; the only thing it can
   send is the transaction that saves it. Home shows a **Save this wallet to
   Ethereum** card; once the wallet's Ethereum balance covers the fee, **Save to
   Ethereum** opens an ordinary send (the fee is on its confirm screen) that
   deploys your Safe on Ethereum and records every key there. Any first send you
   make on Ethereum saves it just the same. After this it can be found from any
   device and network.

<Callout type="warning" title="Choose your keys now">
Your address is computed from the keys you finish with, so keys can't be added,
removed or replaced later. [Signers & security keys](/docs/signers) explains
why, and how to choose.
</Callout>

## What your wallet is

Your wallet is a **Safe smart account** — a contract, not a plain account with one
private key. Your keys are its owners, and any one of them can authorize a
transaction. [The account contract](/docs/account-contract) lists every contract
involved.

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
- the **wallet address** and how its Safe was set up.

That is all. The wallet name, key labels, credential IDs and authenticator
models are not published. Nothing in the record can move your funds; it is what
lets any one of your keys add the wallet to a new device
([recovery](/docs/recovery)). The [privacy policy](/privacy) has the complete
list. Wallets created before December 2026 also have a record in the public
registry on Gnosis Chain, shown on the [registry page](/registry).

## Next steps

- [Receive your first tokens](/docs/send-and-receive)
- [Understand networks and fees](/docs/networks-and-fees)
- [What to do if you lose a device](/docs/recovery)
