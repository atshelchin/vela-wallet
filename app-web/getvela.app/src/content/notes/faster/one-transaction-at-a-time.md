---
title: 'Why transactions on one network land one at a time'
nav: 'One at a time on each network'
description: 'Each operation your wallet signs carries the next number in its sequence on that network, so operations land in order. To do several things at once, batch them.'
facts:
  - 'Order | By nonce, one after another'
  - 'Same nonce twice | Only one runs'
  - 'Next send held for | Up to 10 minutes'
  - 'Batch from a dApp | wallet_sendCalls (EIP-5792)'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - https://github.com/eth-infinitism/account-abstraction/blob/v0.7.0/contracts/core/NonceManager.sol
  - app-web/vela-wallet/src/lib/services/safe-transaction.ts#L2952-L2972
  - rust/crates/vela-core/src/app/send.rs#L1739-L1750
  - rust/crates/vela-core/src/app/send.rs#L1812-L1819
  - rust/crates/vela-core/src/app/tx_tracker.rs#L1457
  - rust/crates/vela-core/i18n/locales/en/componentsUi.json#L253-L254
  - rust/crates/vela-core/i18n/locales/en/componentsUi.json#L270
  - rust/crates/vela-core/src/app/dapp_rpc.rs#L453-L475
docs: send-and-receive
related:
  - paying-less/pay-many-people-one-fee
  - transactions/a-timeout-is-not-a-failure
draft: true
---

That number is the operation's nonce. The EntryPoint contract runs an operation only when its nonce
is the one it expects next for your wallet, and then raises the expected nonce by one. So a second
operation can't land before the first, and two operations with the same nonce can't both land.

## Starting a second one before the first lands

The wallet reads the nonce from the chain for every operation. While the first operation is still
pending, the chain reports the old number, so a second one signed now would take the same nonce and
only one of them would run.

So while your wallet has an operation in flight on a network, the confirm for the next one on that
network is held, with the line "Waiting for your last transaction on this network…". It opens once
the first is final, or after the first has made no progress for ten minutes.

An operation sent from another device isn't tracked here. If it still holds the nonce, the relay
refuses the new one and nothing is sent. The wallet says "Not sent yet" and "Your previous
transaction on this network is still being processed. Try again once it's done." The refused
operation pays no fee, because the fee is a transfer inside the operation.

## Doing several things at once

Put them in one operation. On the send screen, a split or a sweep carries many transfers with one
signature and one fee. A dApp can send several calls with `wallet_sendCalls` (EIP-5792). Vela sends
them as one operation, so they all land or none do.
