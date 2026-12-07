---
title: "Why the wallet's rules live in one Rust core"
nav: 'One Rust core'
description: 'The rules for money, keys and signing live in one Rust library, vela-core, which the web wallet and the extension run as WebAssembly.'
facts:
  - 'Runs under | Web wallet, browser extension'
  - 'Shared core | vela-core, in Rust'
  - 'Delivered as | WebAssembly'
  - 'Old app deleted | 11 September 2026'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - docs/ARCHITECTURE.md
  - specs/039-retire-expo-tree/results.md#L24-L30
  - rust/crates/vela-core/src/app
  - rust/crates/vela-core-wasm/src/lib.rs
  - rust/crates/vela-core/tests/vectors
related:
  - interface/orange-means-money-moves
featured: true
draft: true
---

Vela is the web wallet and the browser extension, both built from one SvelteKit app. Anything
involving money, keys or signing is decided by one Rust crate, vela-core, compiled to WebAssembly.
The app draws what the core decides and carries out what it asks for, such as a passkey prompt, a
storage write or an RPC call.

## Why the core exists

Vela started as a single React Native app. Two problems led to the change:

- Code that had to be correct existed in several copies. Keccak-256 was implemented by hand in both
  TypeScript and Swift, and the Safe address calculation existed in three places. If the copies
  drifted apart, money could go to the wrong address, or the signing sheet could show a different
  transaction from the one being signed.
- Rules learned from bugs lived in UI code. "A passkey must sign once before anything is saved" was
  implemented in React state, and the send screen alone had about forty pieces of state. None of it
  could be tested without a browser.

## How it's used now

The calculations moved to Rust on 28 July 2026, and the business rules followed over the next weeks.
The React Native app was deleted on 11 September 2026.

The rules are tested in Rust, without a browser or a network, against a corpus of test vectors that
is also replayed through the WebAssembly file the web wallet ships. The web wallet and the
extension load that same file, so the two can't disagree about an address or a fee.

The cost is size: the web wallet downloads a WebAssembly file of several megabytes before it
starts.
