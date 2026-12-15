---
title: Signers & security keys
description: 'A Vela wallet can have up to seven signers — passkeys, a nearby phone, or a YubiKey-class security key — and by default any one of them signs. This page explains how keys are chosen and changed, and what to do if a key is compromised.'
---

# Signers & security keys

A Vela wallet is a Safe, and a Safe has owners. Yours can have **up to seven**,
with a threshold of **one** by default: any single signer can authorize a
transaction on its own. That is written `1-of-n`. You can require more — two of
three, say — when you create the wallet or later.

## What can be a signer

Three kinds, and you can mix them freely:

| Method            | What it is                                            | Typical example                                                                                  |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **Platform**      | The authenticator built into the device you are using | Face ID / Touch ID on this phone or laptop, synced by iCloud Keychain or Google Password Manager |
| **Nearby device** | Another device you reach by scanning a code           | Your phone signing for your desktop, over the WebAuthn hybrid transport                          |
| **Security key**  | A removable authenticator on USB or NFC               | YubiKey and other FIDO2 keys                                                                     |

All three are WebAuthn credentials on the **P-256** curve. To the Safe they are
indistinguishable: each is an owner whose signature Safe's passkey module
checks on-chain the same way. (The first key is verified by Safe's shared
signer; each additional key by its own small signer contract, created by Safe's
factory when the wallet is deployed on a chain, or when the key is added.)

Which kinds the wallet can use:

| Where      | This device | Nearby phone (QR) | Security key                    |
| ---------- | ----------- | ----------------- | ------------------------------- |
| Web wallet | Yes         | Yes               | USB or NFC, through the browser |

On a phone or tablet, use the web wallet in its browser — Vela has no phone or
desktop apps.

A security key can be your **first** signer, not only a backup. If you would
rather your wallet never depended on an Apple or Google account at all, create it
with **two** security keys and keep one somewhere safe. (A wallet whose only key
isn't synced anywhere can't be created: the wallet asks for a second key, because
losing that one device would lose the wallet.)

## Changing keys later

Your wallet address is **derived** from the keys it is created with and the
number of signatures it requires. Vela computes it with `CREATE2` from the Safe
setup data — which includes every signer's public key — before anything is
deployed on-chain. That is what lets you receive funds at an
address that does not exist yet.

Afterwards you can add, remove or replace a key, or change how many signatures
are required, from the wallet's Keys screen; the address stays the same. A dApp
can't change your keys. Each network holds its own copy of your Safe, so a change
is made on Ethereum first — the wallet's record — and then each other network you
use is updated to match. The wallet shows which networks need updating.

Until a network is updated, it still has the old keys. On a network where your
wallet isn't deployed yet, that means the keys it was created with.

## What this actually protects you from

**Losing a device.** With more than one signer, a lost phone is an
inconvenience: another key signs. With exactly one signer and OS sync switched
off, a lost phone is a lost wallet — which is why "your passkey syncs
automatically" is a description of a setting you control, not a guarantee we
can make on your behalf.

**A platform account you no longer trust.** If your passkey lives in iCloud
Keychain or Google Password Manager, whoever controls that account can
potentially use it. A security key is held by you and syncs nowhere.

And what it does **not** protect you from, because `1-of-n` cuts both ways:
adding a second key adds a second way _in_, not a second lock. Anyone who
obtains any one of your signers can sign alone, a change of keys included.
Requiring two or more signatures closes that, at a cost: with fewer keys left
than the wallet requires, it can't sign. More keys means more resilience
against loss and more surface against theft; that is the trade, and it is yours
to make.

## If a key may be compromised

If one of your keys may be in someone else's hands — an unlocked phone that
went missing, a passcode someone saw, an Apple or Google account you no longer
control — **remove it**, then **update every network you use**. Until a network
is updated, that key may still sign there — on a network where the wallet isn't
deployed yet, the keys it was created with control it, a removed one included.

## Recovering, versus adding

These are different things and the docs keep them apart:

- [Recovery & sign-in](/docs/recovery) — getting back to an existing wallet on
  a new device with a key you already have.
- This page — deciding which keys exist at all.
