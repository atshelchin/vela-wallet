---
title: Self-hosting guide
description: 'Everything Vela runs for you, what each piece does, and how to replace it with your own — the relay and the apps — what needs no service at all, plus the one thing you cannot replace and how to live without getvela.app.'
---

<script>
	import Callout from '#lib/components/Callout.svelte';
</script>

# Self-hosting guide

Your money is in a Safe contract on-chain, controlled by your keys. Vela holds no
key and no role on your Safe, so nothing it runs can move or freeze your money by
itself; it does write and serve the software that asks your keys to sign. What
Vela runs is the machinery that makes the wallet
convenient: a relay that submits your transactions, SignThis, and the
apps themselves. Everything else the wallet needs comes from the chain: the
networks are built into the apps, prices are read from Chainlink's feeds on
Ethereum, and your wallet's keys are recorded by its own Safe on Ethereum.

This page lists every one of those pieces, what breaks without it, and how to
run your own. It also covers the one piece you cannot replace — the domain your
passkeys belong to — and what to do if getvela.app goes away.

<Callout type="info" title="Who this page is for">
You should be comfortable with a terminal, Docker or Cloudflare Workers, and
funding an address on a chain. Nothing here is needed to use Vela day to day.
</Callout>

## The map

| Piece                     | What it does                                                                          | Vela's default                     | Can you replace it?                                                           | Without it                                                             |
| ------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| **Relay**                 | Receives your signed operation, pays the gas, submits it, collects the fee you signed | `vela-relay-cf.getvela.app`        | Yes — run [vela-relay](#relay) and point the wallet at it                     | You can't send                                                         |
| **SignThis**              | Shows what you sign and signs it, on a page checked before every signature            | `signthis.getvela.app`             | Only on your passkeys' domain — see [SignThis](/docs/clear-signing-self-host) | The web wallet can't sign; the extension can confirm in its own screen |
| **Your Safe on Ethereum** | The record of your wallet's keys: its owners and each key's public key                | Its first transaction on Ethereum  | Not needed — it is your own contract                                          | —                                                                      |
| **Networks**              | Each network's name, coin, RPC endpoint, explorer and logo                            | Built into the apps                | Nothing to replace — add any other network in Settings                        | —                                                                      |
| **Prices**                | Values in your display currency                                                       | Chainlink price feeds on Ethereum  | Nothing to replace — read through your Ethereum RPC node                      | Values show as unavailable; amounts in coins are unaffected            |
| **RPC nodes**             | Reading balances, simulating transactions, reading prices and wallet keys             | Public endpoints per network       | Yes — per network, in Settings → Networks                                     | Vela fails over between endpoints                                      |
| **The apps**              | The wallet itself                                                                     | wallet.getvela.app, release builds | Yes — [build them](#web-app)                                                  | —                                                                      |
| **getvela.app**           | The domain your passkeys belong to                                                    | —                                  | **No** — see [below](#if-getvela-app-disappears)                              | —                                                                      |

Wallets created before December 2026 also have a record in the public-key
**registry contract** on Gnosis (`0x94fD…1EA9`). Nobody owns it and Vela no
longer writes to it; the apps read it directly, through your RPC nodes, to add
such a wallet to a new device.

A few third-party services are also contacted and are not Vela's: the public
function-selector databases (sourcify, openchain, 4byte) used as a last resort
when decoding a transaction, the authenticator directory that names your
security key model, and Apple's and Google's tunnel servers when you sign with
a phone by scanning a QR code.

## The one thing you cannot replace: the passkey's domain

<span id="if-getvela-app-disappears"></span>

A passkey belongs to the website it was created for. Vela's keys are created for
`getvela.app`. Browsers offer them only to pages on getvela.app or its subdomains
(or to origins getvela.app declares as related). Outside a page the rule is
looser: Chrome lets an extension with permission for getvela.app use them — which
is how the extension keeps working, and why software you run matters.
Two things follow.

**A copy of the web wallet on your own domain is a different wallet.** Served
from `wallet.example.com`, the same code creates passkeys for
`wallet.example.com` — new keys, and therefore a new address. It cannot sign for a wallet created at
wallet.getvela.app. That copy is still useful: for a wallet you create there,
or to run the whole stack yourself from scratch.

**For an existing wallet, these still work if getvela.app is offline or gone:**

| Way in                                                                  | Keys it can use                                                                                                              | Where to get it                                                                                             |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| The **Vela browser extension** (Chromium browsers: Chrome, Edge, Brave) | Any key the browser can reach: this device's passkey, a USB security key (NFC where the computer supports it), a phone by QR | A release zip from [GitHub](https://github.com/mondaylabsltd/vela-wallet/releases), or [build it](#web-app) |

The extension can use `getvela.app` keys because Chrome lets an extension with
permission for a site use that site's passkeys. The browser checks that
permission locally; we have measured it working, though not yet with the domain
actually offline. An extension you build yourself works the same way, because the
browser grants the permission, not a store.

[SignThis](/docs/clear-signing-self-host) is not a way in on its own: it signs
requests that the web wallet or the extension sends it — and a deployment on
your own domain signs only with passkeys created for that domain.

<Callout type="warning" title="Whoever controls the domain can ask for a signature">
Any page served from getvela.app or one of its subdomains — or by whoever
controls the domain in future — can ask your keys for a signature, and the system
prompt shows "getvela.app", not the transaction. This is how passkeys work
everywhere. Vela's website forbids its own pages from using passkeys for this
reason. It is also why the extension matters: it carries its
own code, although by default they still use services under getvela.app,
such as the relay.
</Callout>

## Point the wallet at your relay

The web wallet and the extension keep every service address under **Settings →
Service endpoints**, one row per service: the relay, signing (SignThis) and
the AI agent. Open **Relay** and press **Change** to enter your
relay's address. **Reset** appears while the address is your own and brings back
Vela's; **Reset all**, under the list, returns the relay and the SignThis list to
Vela's own. The wallet calls
`/api/health` and shows a badge, green only when the endpoint names itself
`vela-relay` and reports `status: "ok"`. It saves what you type either way —
wait for green. A changed endpoint takes effect on the next call rather than the
next launch.

The apps no longer have chain-data, passkey-index or fiat-rate fields: those
services are gone, and nothing replaced them but the chain.

## Run your own relay

<span id="relay"></span>

The relay is [vela-relay](https://github.com/mondaylabsltd/vela-wallet/tree/main/services/vela-relay) (Rust,
MIT). One deployment serves every chain: the wallet calls
`https://your-relay/<chainId>`. It must be vela-relay — the wallet asks for a
fee quote with a Vela-specific method that generic ERC-4337 bundlers don't
implement.

**What you need**

- Either Docker plus a Redis and an [Iggy](https://iggy.apache.org) server you
  already run, or a Cloudflare account on **Workers Paid** with Node.js and a Rust
  toolchain (with the `wasm32-unknown-unknown` target) on your machine.
- An `OPERATOR_SECRET` (hex, at least 32 bytes). It derives one treasury address
  and a pool of relayer addresses, the same on every chain. Keep it secret: it
  controls the relay's funds.
- Gas on every chain you want to serve: send the chain's coin (pathUSD on Tempo)
  to your treasury address. The treasury tops up the relayers.

**Docker**

```sh
git clone https://github.com/mondaylabsltd/vela-wallet
cd vela-wallet/services/vela-relay
cp .env.example .env
# in .env: VELA_RELAY_IGGY_URL, VELA_RELAY_REDIS_URL, OPERATOR_SECRET,
# and VELA_RELAY_IMAGE set to a release image you trust (see docs/docker.md)
docker compose pull relay
docker compose up -d --no-build
curl --fail http://127.0.0.1:4567/readyz
```

Either works: the published image is quickest, and `docker compose up --build`
builds the same thing from the source you can read. Without Docker,
`cargo run --release --bin vela-relay` runs it directly.

**Cloudflare Workers**

```sh
cd vela-relay/vela-relay-cf
npx wrangler queues create vela-relay-ops
npx wrangler queues create vela-relay-dlq
npx wrangler secret put OPERATOR_SECRET
npx wrangler deploy
```

**Check it**

```sh
curl https://your-relay/api/health        # {"service":"vela-relay","status":"ok",…}
curl https://your-relay/v1/treasury/100   # your treasury address on Gnosis, and whether it needs gas
```

Then enter `https://your-relay` under **Service endpoints → Relay**.

**Know this**

- The fee the wallet pays goes to your treasury. The wallet computes it the same
  way whichever relay you use (see [networks & fees](/docs/networks-and-fees)).
- A custom network you added before changing the relay keeps the relay address
  it was added with.
- The relay is an ordinary bundler for your wallet: it sponsors nothing. Your
  wallet's first transaction on Ethereum, which saves it there, is paid like every
  other from the wallet's own balance (on Ethereum: ETH, or a supported stablecoin
  — USDC, USDT, DAI or PYUSD). The relay's README lists the settings of the release you
  run, including where it reads each chain's details from.
- A network on your own machine or local network (`localhost`, `192.168.…`) can
  only be served by a relay that can reach it. On a relay that only you can
  reach, set `VELA_RELAY_ALLOW_PRIVATE_RPC=true` and put the node's address in
  `VELA_RELAY_EXECUTOR_RPC_URLS`; the relay's [RPC notes](https://github.com/mondaylabsltd/vela-wallet/blob/main/services/vela-relay/docs/rpc.md) explain both.
  Vela's own relay never calls a private address.

## What needs no service

<span id="index"></span>
<span id="chain-data"></span>
<span id="exchange-rates"></span>

Three services Vela used to run are gone, and there is nothing to self-host in
their place:

- **Finding your wallet on a new device.** You enter the wallet's address. The
  app reads that Safe's owners and each key's public key from Ethereum, checks
  that those keys derive the address you entered, and asks one of your passkeys
  to sign; the signature must verify against one of them. A wallet with more
  than one key that is not saved to Ethereum yet can be added only with every one
  of its passkeys: the app checks that together they derive the address. A one-key
  wallet that is not saved yet is recognised from the signature alone. Wallets
  created before December 2026 are found from the registry contract on Gnosis by
  the passkey alone, with no address to type. No index is asked.
- **Network details.** The networks Vela ships, with their coins, endpoints,
  explorers and logos, are built into every app. A network you add is described
  by what you type, or by what the dApp that asked for it said.
- **Prices.** Values in your display currency come from Chainlink's price feeds
  on Ethereum mainnet, read through your Ethereum RPC node. A feed that has not
  updated within its heartbeat shows as unavailable, never as a stale number.

## Build the apps yourself

<span id="web-app"></span>

All the apps are in [one repository](https://github.com/mondaylabsltd/vela-wallet)
(MIT). The README lists each app's build steps; the short version:

| App               | Build                                                                                                                            | Signs for your existing getvela.app wallet?              |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Browser extension | `cd app-web/vela-wallet && bun install && bun run build:extension`, then load `extension/dist` unpacked at `chrome://extensions` | Yes, with any key                                        |
| Web wallet        | `cd app-web/vela-wallet && bun install && bun run build`; deploys as a Cloudflare Worker                                         | No — on your domain it is a different wallet (see above) |

## Add a network Vela doesn't ship

Vela runs on any EVM chain that has the P-256 precompile and the standard
contracts it checks for. Add it in **Settings → Add network** by typing its chain
ID, name, coin symbol and RPC URL. [Chain setup](/chain-setup) tells you what a
chain is missing and deploys what anyone can deploy; [networks & fees](/docs/networks-and-fees)
explains the requirements. The check includes the two contracts a wallet with
more than one key needs, and marks them as such — a chain without them still
runs a one-key wallet. On any network other than Ethereum, the wallet builds its
deployment from the keys it reads from Ethereum, so save the wallet to Ethereum first.

## What still points at Vela after all this

If you replace everything above, these remain:

- **The authenticator directory** that names security-key models — cosmetic;
  the apps fall back to a generic name.

And these are not Vela's: public selector databases, Apple's and Google's
phone-sign-in tunnels, and whichever RPC providers you choose.

Next: [SignThis, and how to run your own](/docs/clear-signing-self-host).
