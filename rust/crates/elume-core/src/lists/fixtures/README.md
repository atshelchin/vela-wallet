# List fixtures

Small excerpts of each default list, fetched once on 2026-11-21 and trimmed
(the entries kept are the first ones of each file, plus the tokens the tests
name). Parsed by `lists/tests.rs` only; never fetched by the tests.

| File | Source | Commit / version |
|---|---|---|
| `uniswap-default.json` | https://tokens.uniswap.org (Uniswap Labs Default; 6 of 2176 tokens; `tags` dropped) | list v22.34.0, timestamp 2026-11-19T18:01:01.413Z |
| `safe-v1.4.1-safe.json` | https://raw.githubusercontent.com/safe-global/safe-deployments/main/src/assets/v1.4.1/safe.json (`abi` emptied; chains 1, 10, 324, 5042002 kept) | safe-global/safe-deployments@ca9cb0d2d5f5175fc8e41d579f356748d2bc1c62 (2026-11-05) |
| `uniswap-contracts-1.json` | https://raw.githubusercontent.com/Uniswap/contracts/main/deployments/json/1.json (4 `latest` entries; `history` emptied) | Uniswap/contracts@335ff391dd9969a39e0d5c229cc5beeb0707fae6 (2026-11-20); `5042002.json` answers HTTP 404 |
| `ofac-ETH.json`, `ofac-USDT.json` | https://raw.githubusercontent.com/0xB10C/ofac-sanctioned-digital-currency-addresses/lists/sanctioned_addresses_{ETH,USDT}.json (first 4 / 3 entries) | 0xB10C/ofac-sanctioned-digital-currency-addresses@4acd0ef8ec5f6801dd2f9bab8a6ed7130f043cb0 (2026-11-20) |
| `scamsniffer-address.json` | https://raw.githubusercontent.com/scamsniffer/scam-database/main/blacklist/address.json (first 4 of 2530) | scamsniffer/scam-database@b67b9d5257c61e1fef3c714a9e6212b71a88b443; the file's last change: 6765d64f3f573ad45949d1c97046d7bf2302395c (2024-02-28) |

Licences: Safe deployments MIT; OFAC (0xB10C) MIT; ScamSniffer GPL-3.0;
Uniswap/contracts names no licence; the Uniswap Labs Default list file states
none. The excerpts are kept as test data with their source named.
