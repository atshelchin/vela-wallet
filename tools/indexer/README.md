# indexer

Rebuilds sub3's statistics from contract events and checks them against the contract's own counters. Every payment
emits one `Paid` event (registrations included), so summing `Paid` gives all revenue and all fees; see
[docs/INTERFACES.md](../../docs/INTERFACES.md) §1.5.

```sh
npm install
node index.mjs --rpc https://rpc.testnet.arc.network --chain 5042002 --out report.json
node index.mjs --rpc http://127.0.0.1:8547 --contract 0x… --from 0      # local
npm test
```

The report has the number of merchants and products, registration income, totals, and breakdowns by merchant
(`acme`), product (`acme/app`), item and day. The command exits non-zero when the events and `globalStats()`
disagree, so it also works as a scheduled consistency check. `aggregate.mjs` has no I/O; use it to load the same
numbers into any database or dashboard.
