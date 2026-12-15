---
title: 'Your number format is a setting, not a guess'
nav: 'Number format'
description: 'Vela groups digits and writes the decimal mark the way you choose in Settings, not the way your browser or operating system would.'
facts:
  - 'Presets | Four, plus Automatic'
  - 'Default | Automatic'
  - 'Indian grouping | 12,34,567.89'
checked: '2026-12-07'
commit: '5ab25a40b'
sources:
  - rust/crates/vela-core/src/l10n/mod.rs#L5-L14
  - rust/crates/vela-core/src/l10n/number.rs#L52-L116
  - rust/crates/vela-core/src/prefs.rs#L47
  - rust/crates/vela-core/src/prefs.rs#L165-L173
  - app-web/vela-wallet/src/lib/services/locale-format.ts#L1-L79
  - app-web/vela-wallet/src/lib/settings/fixtures.ts#L195-L240
  - rust/crates/vela-core/src/l10n/amount_text.rs#L18-L45
  - rust/crates/vela-core/src/l10n/currency.rs#L1-L42
  - rust/crates/vela-core-wasm/src/lib.rs
  - app-web/vela-wallet/src/lib/wallet/live.ts#L168-L188
  - rust/crates/vela-core/i18n/locales/en.json#L48-L52
related:
  - balances/decimal-comma
  - settings/display-currency
draft: true
---

Under Settings → Appearance → Number format you choose how Vela groups digits and which decimal
mark it uses. There are four presets:

- 1,234,567.89
- 1.234.567,89
- 1 234 567,89
- 12,34,567.89, the Indian style: the last three digits, then groups of two

The default is Automatic. It reads your system's number conventions, picks the closest of the four
presets, and formats exactly as that preset does.

## Why Vela doesn't use the system formatter

Browsers and operating systems format numbers from their own locale data, so the same balance could
read one way in one browser and another way on another machine. Vela writes every figure itself from
the chosen preset. Once a preset is set, a total doesn't depend on which browser or system shows it.
The space preset, for example, uses an ordinary space, even where French formatting would use a
narrow no-break space.

The preset decides how figures are shown. When you type an amount, a single comma is read as a
decimal point under every preset, because a phone's keypad follows the device's region rather than
this setting.

## What the preset doesn't decide

Each currency sets its own number of decimals, from one table in the shared core: none for the yen,
the won and the rupiah, two for the other currencies Vela offers. The preset only decides how those
digits are grouped and which mark separates them.
