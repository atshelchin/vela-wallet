---
title: FAQ
description: 'Short answers about custody, keys, recovery, networks, fees, what Vela can see, open source, and what happens if Vela goes away.'
---

# FAQ

## Is Vela self-custodial?

Yes. Your wallet is a Safe smart account controlled only by your keys, which stay
in your devices, your password manager or your security keys. Vela holds no key
and no role on it, so it can't move, freeze or recover your funds by itself. It
does write the software that asks your keys to sign — see the
[threat model](https://github.com/atshelchin/vela-wallet/blob/main/docs/SECURITY-MODEL.md).

## Is there really no seed phrase?

Really. Your keys are passkeys, and a passkey has no secret you can write down or
type. See [how passkeys work](/docs/passkeys).

## What do I need to create a wallet?

A device that supports passkeys (a recent phone or computer with Face ID,
fingerprint or Windows Hello), or two hardware security keys. No email, no
account, no starting balance. You can create the wallet with up to seven keys, and
add, remove or replace keys once it is saved to Ethereum. See
[create your wallet](/docs/create-wallet).

## What happens if I lose my phone?

Sign in on a new device with any other key: the same passkey synced through
iCloud Keychain or Google Password Manager, another phone, or your security key.
If the phone held your only key and that key wasn't synced, the wallet can't be
recovered. A wallet left with fewer keys than the signatures it needs can't sign
either. See [recovery & sign-in](/docs/recovery).

## Which networks and tokens are supported?

Six EVM networks are built in — Ethereum, BNB Chain, Base, Polygon, Arbitrum and
Arc, with their testnets — plus any EVM network you add that meets the
requirements. A network Vela no longer ships that you used stays in your list as
one you added. Native coins and ERC-20 tokens. The address is the same on every
network. See [networks & fees](/docs/networks-and-fees).

## What does it cost?

- **The wallet:** the web wallet is free, and comes from no app store. You can
  also build it from source.
- **Each transaction:** a fee paid from your wallet to the relay that submits it
  — Vela's, unless you point the wallet at another relay or run your own. It
  covers the gas plus the relay's margin, with a minimum of about $0.01. The exact
  amount is on the confirm screen before you sign and is part of what you sign.
  There is no deposit and no subscription.
  [How the fee is calculated](/docs/networks-and-fees#fee).
- **No token.** Vela has none and plans none.

## Can I use Vela with dApps?

Yes, on a site that supports Vela Connect: it opens the web wallet at
wallet.getvela.app in a window and asks it to sign there. Vela has no browser of
its own inside the wallet and no browser extension. See
[install](/docs/install#dapps).

## I installed the Vela browser extension. What now?

It is retired. Use [wallet.getvela.app](https://wallet.getvela.app/) and sign in
with the same passkey: the same keys open the same wallet, at the same address.
Then you can remove the extension. [More, including a wallet made under a domain
of your own](/docs/vela-extension).

## What can Vela see or do?

Vela can't read your keys or move your funds by itself. The one service the
wallet uses for every transaction, the relay, sees your IP address, your
address, the operations you submit and the RPC endpoint your wallet uses. On the
web, every signature is confirmed in SignThis, a page loaded from
signthis.getvela.app unless you add a deployment of your own, so that server sees
your IP address too. Prices and your wallet's keys are read from Ethereum through
RPC nodes, not from a Vela service. What becomes public on-chain
is listed on [create your wallet](/docs/create-wallet#what-is-public). The
[privacy policy](/privacy) is the full, authoritative version.

## Is Vela open source?

Yes, all of it, under the MIT licence: the web wallet and its core, SignThis
and its extension, and the relay, on [GitHub](https://github.com/atshelchin/vela-wallet). You can
run your own relay — see the
[self-hosting guide](/docs/self-hosting).

## Is Vela audited?

The contracts your money sits in — Safe and its modules, and the ERC-4337
EntryPoint — are audited. Vela's own code is not, and no audit is scheduled. See
[audits & known issues](/docs/security-audits).

## What if Vela shuts down?

Your funds stay in your Safe on-chain. For an existing wallet, SignThis's own
extension, including one you build yourself, signs with your Vela passkey
(`signthis.getvela.app`, or `getvela.app` for an older wallet) without getvela.app, when a copy of the web wallet you run asks it; every service
is open source for someone else to run. The
[self-hosting guide](/docs/self-hosting#if-getvela-app-disappears) lists the
paths and their limits.

## I have a question that's not here.

Open an issue on [GitHub](https://github.com/atshelchin/vela-wallet/issues), or
reach us on [X](https://x.com/realvelawallet) or [Telegram](https://t.me/velawallet).
