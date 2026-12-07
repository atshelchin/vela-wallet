---
title: 'How your wallet is saved to Ethereum, and why it comes first'
nav: 'Saving your wallet to Ethereum'
description: "Your address exists before your wallet's contract does. The first transaction on Ethereum deploys it and saves its keys there; other networks follow."
facts:
  - 'Before it is saved | Receive on Ethereum only'
  - 'Saved by | Its first transaction on Ethereum'
  - 'Other networks | Read the keys from Ethereum'
  - 'Who can sign it | Any one of your keys'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - rust/crates/vela-core/src/app/activation.rs
  - rust/crates/vela-core/i18n/locales/en/home.json
  - rust/crates/vela-core/i18n/locales/en/receive.json#L44-L47
  - rust/crates/vela-core/src/user_op.rs
  - rust/crates/vela-core/src/safe_config.rs
  - rust/crates/vela-core/src/safe.rs#L172-L186
  - specs/111-slim-vela/spec.md
docs: create-wallet
related:
  - how-it-works/how-your-address-is-made
  - how-it-works/what-happens-when-you-send
  - how-it-works/how-the-fee-is-paid
order: 3
draft: true
---

Vela calculates your address in advance, from the wallet's recipe, so it's known before the Safe
contract that will control it exists. An address like this is called counterfactual.

Until the contract is deployed on Ethereum, the list of your wallet's keys is stored only in this
browser. If the browser's data is cleared before then, the wallet may not be recoverable. So a new
wallet starts on Ethereum: its Receive screen offers Ethereum only ("Until this wallet is saved to
Ethereum, receive on Ethereum only."), and every other network reads "Opens once saved to
Ethereum".

## What the first transaction on Ethereum does

ERC-4337 is the standard Vela's wallet uses: you sign an operation, and a shared contract called
the EntryPoint runs it. When there is no code at your address, the operation also carries Safe's
proxy factory and the call that deploys your Safe and runs its setup. That setup configures every
one of your keys, so after it lands, anyone can read the keys from your Safe on Ethereum.

The home screen shows a card, "Save this wallet to Ethereum". Once the wallet holds enough ETH, or a
supported stablecoin, on Ethereum to pay the fee, its Save to Ethereum button opens an ordinary
send that moves no money. Any other first transaction on Ethereum saves it just the same.

The deployment data is part of what your key signs, so the relay can't change it. Setup creates the
signer contracts for keys two to seven before the signature is checked, so any one of your keys can
sign it.

## Other networks

Until the wallet is saved, the wallet refuses to send on any other network: "Save this wallet to
Ethereum first". Afterwards, your first send on another network deploys a copy of the Safe there.
Vela builds that deployment from the keys it reads on Ethereum, and checks they give your address
before it sends.

Receiving costs you nothing, because the sender pays for their transaction. A network's first send
also pays for the deployment, so it costs more than later ones. The fee is shown before you sign.
