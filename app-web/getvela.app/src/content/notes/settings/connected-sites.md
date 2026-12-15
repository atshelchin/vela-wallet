---
title: "Connected sites don't expire"
description: 'A site you connect stays connected on that device until you disconnect it. Vela never ends a connection after a set time.'
facts:
  - 'Expires | Never'
  - 'Applies to | Sites connected through Vela Connect'
  - 'Disconnect revokes approvals | No'
checked: '2026-12-14'
commit: '9029ef5e9'
sources:
  - rust/crates/vela-core/src/app/dapp_permissions.rs
  - app-web/vela-wallet/src/lib/dapp/request.ts
  - app-web/vela-wallet/src/lib/settings/live.ts
  - specs/080-site-content-accuracy/claim-ledger.md#L27
docs: install
related:
  - settings/sign-out-remove-or-clear
draft: true
---

When you press "Connect" on a site's request, Vela saves a permission for that site on the device.
It records the site, the address it was given and the network it connected on. While the
permission is there, the site can see your address and ask you to sign.

This note is about sites connected through Vela Connect.

## Which address does a site see?

The address it connected with, and only while that account is the one signed in. A connection is
never moved to another account: when another account is signed in, the site is asked to connect
again.

## How do you disconnect?

In Settings → Device storage, the Connections group lists each connected site. "Disconnect"
removes one, and "Disconnect all" removes every connection on the device.

## What disconnecting doesn't undo

Disconnecting removes the permission from this device only. Connections aren't synced, so a site
you connected on another device stays connected there.

It also changes nothing on chain. A token approval you gave the site stays in force until you send a
transaction that revokes it. A permit you signed can still be used until its deadline.
