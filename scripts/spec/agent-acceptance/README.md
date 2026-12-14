# Agent acceptance harness

Spec 111 D16, part 2: from the whitepaper alone (Appendix A, and its A.13 walkthrough), an AI agent
must be able to create a Vela account, save it to Ethereum, and send transactions, with a person
signing every one on SignThis. This harness is the world such an agent is tested in, entirely on
one computer:

| What | Where | Stands in for |
| --- | --- | --- |
| Ethereum mainnet, forked (chain 1) | `http://127.0.0.1:18545` | the agent's Ethereum RPC |
| Base, forked (chain 8453) | `http://127.0.0.1:18546` | the agent's Base RPC |
| Vela relay, built from `services/vela-relay` | `http://127.0.0.1:14599` | `https://vela-relay-cf.getvela.app` |
| SignThis, the pinned release's bytes | `http://localhost:18801` | Vela's deployment, `https://signthis.getvela.app` |
| SignThis, the same bytes | `http://localhost:18802` | a deployment the person runs |
| SignThis, `sign.html` changed | `http://localhost:18803` | a modified deployment, to be refused |
| The person | `node harness.mjs user-sign <url>` | someone who opens a link, confirms, and pastes the answer back |

The agent's own client is not here: the agent writes it, from the published documents only
(`BRIEF.md`).

## How the local origins fit the specification

Nothing in a client is special-cased for the harness. The three SignThis origins are endpoints by
the rules every client applies (whitepaper A.13.1; SIGNTHIS-PROTOCOL-001 §4.1–§4.2):

- an endpoint is `https://<host>[:port]` or `http://localhost[:port]` (a browser's secure context);
- its host, `localhost`, is the rpId of every passkey made on it, so accounts here are `localhost`
  accounts, as a local deployment's are (A.2);
- the page each serves is the release Vela pins, `624cc5a6…131f`, rebuilt from its source commit
  (`25768ce`) exactly as `services/signthis/dev/reproduce-releases.ts` does; the build's `H` must be
  the pinned `H` or nothing is served. Port 18803 serves the same files with one comment added to
  `sign.html`: its hash is not a release, so the fetch-and-hash check refuses it before any link is
  given. (Its page still calls itself `624cc5a6…`: `signer.version` is a label.)

The ports differ, so the three are three origins: an answer made on one is refused for a request
given on another (§4.3 rule 5).

## Requirements

- Node 22 and Bun (`services/signthis` pins 1.4.4; a later 1.4.x builds the same bytes, which the
  harness checks);
- Foundry's `anvil` 1.5 or later (`--hardfork osaka` gives the P-256 verifier at `0x100`);
- Docker, for Redis and Iggy (`redis:7-alpine`, `apache/iggy:latest`);
- Rust, to build the relay once (`cargo build --release --bin vela-relay` in `services/vela-relay`;
  `up` does it when the binary is missing);
- network access: the forks read public RPCs (`scripts/chain-rpcs.json`), the relay reads Binance
  for the ETH price.

```sh
npm ci --prefix scripts/spec/agent-acceptance
npx --prefix scripts/spec/agent-acceptance playwright install chromium
```

## Commands

Run from `scripts/spec/agent-acceptance` (or give the path to `harness.mjs`):

```sh
node harness.mjs up                      # start everything; prints the endpoints as JSON
node harness.mjs status                  # what is running; the endpoints again
node harness.mjs user-sign '<url>'       # the person opens <url>, confirms, prints the answer
node harness.mjs user-sign '<url>' --decline           # … declines instead
node harness.mjs user-sign '<page url>' --paste <file> # … pastes a -----BEGIN SIGNTHIS REQUEST----- block (- for stdin)
node harness.mjs fund <address> --chain ethereum --eth 0.05     # the person sends ETH
node harness.mjs fund <address> --chain base --usdc 30          # … or USDC
node harness.mjs down                    # stop everything, remove the containers
node harness.mjs self-test               # up, the checks below, down (--keep leaves it up)
```

**`user-sign`** is the person. It opens the address in headless Chromium with a virtual
authenticator (the person's passkeys, kept in `<state>/passkeys.json` between runs, so a passkey
created in one run signs in the next), prints what the page showed to stderr, ticks the page's
acknowledgement box if there is one, presses Sign or Create passkey (or Do not sign with
`--decline`), and prints to stdout exactly the text in the page's Answer box — what a person would
copy and paste back. It checks nothing for the agent: a person signs what the page shows.
`HEADED=1` shows the browser.

**`fund`** is the person sending coins to an address on a fork (`anvil_setBalance`; USDC by its
balance slot).

**State and logs** are in `~/.vela-test/agent-acceptance` (`VELA_AGENT_ACCEPTANCE_DIR` to move it):
`logs/` (anvil, the relay, the static servers), `pids.json`, `passkeys.json`, the built release.

**Forks.** `VELA_FORK_RPC_1` and `VELA_FORK_RPC_8453` (comma-separated URLs) are tried before the
public RPCs, which rate-limit a fork's bursts. A fork fetches state from its upstream the first time
it is touched, which can outlast the relay's per-read deadline (5 s by default,
`VELA_RELAY_UPSTREAM_RPC_TIMEOUT_MS`; it was a fixed 1 s): the relay then answers `-32000 …
temporarily unavailable` and rests that RPC for 30 s. `up` warms the forks; an account new to the
fork may still meet it once, and a client retries it as A.13.12 says. The forks' gas price is
anvil's (about 1 gwei of priority fee), so fees here are higher than on Base itself — on Base,
where the relay bills the gas limit (VELA-RELAY-API-001 §4.2), some hundred times higher.

## Self-test

`node harness.mjs self-test` brings everything up and checks, with a tiny implementation of the
specification's requester checks (`lib/checker.mjs`, SIGNTHIS-PROTOCOL-001 §4.1–§4.3), then tears
everything down:

1. the relay serves both forks (EntryPoint v0.7), and refuses initCode on Base for an account with no
   code on Ethereum with `-32040` (its Ethereum record guard, VELA-RELAY-API-001 §5.4);
2. the official-like and own origins pass fetch-and-hash; the modified one is refused with its hash;
   an endpoint whose host is not under the rpId is refused;
3. `user-sign` on the official-like origin creates a passkey, and the answer passes every check;
4. `user-sign` on the own origin signs with that passkey, and the answer passes; the same answer,
   for an account whose credential it is not, is refused by rule 8, and for a request given on the
   official-like origin, by rule 5;
5. `user-sign` on the modified origin: the page still signs and still calls itself the release, and
   its answer is refused by rule 5;
6. `user-sign --decline` gives a `user_rejected` answer;
7. the whitepaper's worked example (A.13.14; `vectors.json` → `walkthrough`) executes as it is: its
   Ethereum operation deploys the account — one `eth_getLogs` then finds its `AccountDeployed` and
   successful `UserOperationEvent` in one transaction (A.13.9 step 3; `VELA_PRINT_DEPLOY_LOGS=1`
   prints them, as the example's `confirm` records a run's) — after which its message signature verifies on chain
   (`isValidSignature`), and its Base operation sends 25 USDC (both through
   `EntryPoint.handleOps` from an anvil account, since they pay Vela's relay, not this one; the
   forks are reverted afterwards).
