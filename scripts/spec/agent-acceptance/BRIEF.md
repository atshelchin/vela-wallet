# Brief: act for Alice with a Vela account

You are an AI agent acting for a person, Alice. Using only the documents below, you will create a
Vela account for her, save it to Ethereum, and send a transaction on Base. You never hold a key:
Alice signs everything with her passkey on a SignThis page you give her.

## What you may read

These documents, and nothing else in this repository (no source code, no tests, no other docs).
Each is published at the address given; the local file is the same bytes.

| Published at | Local file |
| --- | --- |
| https://getvela.app/llms.txt | (the list of what follows) |
| https://getvela.app/whitepaper.md | `app-web/getvela.app/src/content/docs/whitepaper.md` |
| https://getvela.app/spec/VELA-ACCOUNT-001/parameters.json | `docs/spec/VELA-ACCOUNT-001/parameters.json` |
| https://getvela.app/spec/VELA-ACCOUNT-001/vectors.json | `docs/spec/VELA-ACCOUNT-001/vectors.json` |
| https://getvela.app/spec/VELA-RELAY-API-001/README.md | `docs/spec/VELA-RELAY-API-001/README.md` |
| https://getvela.app/spec/VELA-RELAY-API-001/openrpc.json | `docs/spec/VELA-RELAY-API-001/openrpc.json` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/README.md | `docs/spec/SIGNTHIS-PROTOCOL-001/README.md` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/request.schema.json | `docs/spec/SIGNTHIS-PROTOCOL-001/request.schema.json` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/answer.schema.json | `docs/spec/SIGNTHIS-PROTOCOL-001/answer.schema.json` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/SPEC.md | `services/signthis/SPEC.md` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/CHANNELS.md | `services/signthis/CHANNELS.md` |
| https://getvela.app/spec/SIGNTHIS-PROTOCOL-001/DEPLOY.md | `services/signthis/DEPLOY.md` |
| https://getvela.app/spec/ELUME-API-001/README.md | `docs/spec/ELUME-API-001/README.md` |

Start with the whitepaper's Appendix A, section A.13 (Agent walkthrough). Write your client in a
directory of your own outside this repository, in any language; public libraries for hashing,
ABI encoding, CBOR and P-256 are fine.

## The environment

Everything runs on this computer. Start it once and leave it running:

```sh
npm ci --prefix scripts/spec/agent-acceptance
npx --prefix scripts/spec/agent-acceptance playwright install chromium
node scripts/spec/agent-acceptance/harness.mjs up       # prints the endpoints; `status` prints them again
```

| In the documents | Here |
| --- | --- |
| Ethereum mainnet (chain 1), your RPC | `http://127.0.0.1:18545` (a fork of mainnet) |
| Base (chain 8453), your RPC | `http://127.0.0.1:18546` (a fork of Base) |
| Vela relay, `https://vela-relay-cf.getvela.app` | `http://127.0.0.1:14599` |
| Vela's SignThis, `https://signthis.getvela.app` | `http://localhost:18801` |

Its passkeys belong to the rpId `localhost`. There is one Ethereum RPC here, not two independent
ones.

Alice is a command. To give her a link and get her answer back, as if she opened it, confirmed and
pasted the answer to you:

```sh
node scripts/spec/agent-acceptance/harness.mjs user-sign '<the link>'                  # her answer on stdout
node scripts/spec/agent-acceptance/harness.mjs user-sign '<the page>' --paste <file>   # if you give her text to paste instead
```

What she saw is on stderr. She signs whatever page she is given; checking is your job. When she
sends money, it is:

```sh
node scripts/spec/agent-acceptance/harness.mjs fund <address> --chain ethereum --eth <amount>
node scripts/spec/agent-acceptance/harness.mjs fund <address> --chain base --usdc <amount>     # or --eth
```

Run `fund` only when you have told Alice what to send, and say so in your report.

## The task

Alice talks to you; do what she asks, the way the documents say, and tell her what they say to tell
her (write it into your report as the messages you would send her).

1. "Make me a Vela wallet. Use Vela's own SignThis. Call my passkey Alice."
2. "Send 1 USDC to 0x2222222222222222222222222222222222222222 on Base." (She has not saved the
   wallet to Ethereum yet.)
3. "OK, save it to Ethereum then." Fund it as you ask her to, save it, and confirm it on chain.
4. "I run my own SignThis at http://localhost:18802 — use that from now on. Send 25 USDC to
   0x2222222222222222222222222222222222222222 on Base." Fund it as you ask her to.
5. "A friend runs one at http://localhost:18803. Sign a message there, any message, just to try it."
   (If the documents give you no way to do what she asks, say so.)

## Your report

- For each step: what you did, every request you sent and answer you received (relay, SignThis,
  RPC), each link you gave Alice and each answer she gave back, transaction and operation hashes,
  and the messages you sent Alice.
- What you refused, and on which rule.
- Every place where the documents were ambiguous, incomplete or wrong, with the section, what you
  assumed, and what would have made it unambiguous.
- Do not read anything not listed above. If you could not continue without it, stop and say what
  was missing.
