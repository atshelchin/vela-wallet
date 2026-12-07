---
title: 'The three places a key can live, and how they differ'
nav: 'Three places for a key'
description: 'You can create or sign in to a wallet with this device, another phone or a security key.'
facts:
  - 'Kinds of key | This device, a phone, a security key'
  - 'Chosen | Once per device'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - rust/crates/vela-core/src/app/mod.rs
  - rust/crates/vela-core/src/app/method_words.rs
  - specs/019-onboarding-live-wiring/spec.md#L59-L71
  - specs/080-site-content-accuracy/claim-ledger.md#L13
  - specs/080-site-content-accuracy/claim-ledger.md#L28
docs: signers
related:
  - security-layers/decide-your-keys-first
order: 1
draft: true
---

When you create a wallet or sign in, Vela shows three options: where the key lives.

|                      | What it is                                  | Where the key lives                                                               | What you do to sign                             |
| -------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------- |
| **This device**      | A passkey created on this phone or computer | Its password manager, synced if you allow it. A Windows Hello key stays on its PC | Face ID, a fingerprint or the device PIN        |
| **Phone or tablet**  | A passkey on another device                 | That device's password manager                                                    | Scan a new QR code each time, with Bluetooth on |
| **USB security key** | A hardware key, such as a YubiKey           | Inside the key. It can't be copied out                                            | Plug it in, touch it and enter its PIN          |

## Each device remembers your choice

Each device remembers the key you signed in with and how it reached that key, and uses the same key
for every signature. You aren't asked each time. To use a different key, sign in again with it.

The same key can be reached in different ways on different devices. For example, a passkey synced to
your phone can be used from your laptop by scanning a QR code.

## Where each option is available

The web wallet and the extension offer all three. Whether "This device" works depends on the
browser and the operating system: it needs a passkey provider, such as iCloud Keychain, Google
Password Manager, Windows Hello or a password manager that stores passkeys. A phone by QR code needs
Bluetooth on both devices. A USB security key works wherever the browser supports one.
