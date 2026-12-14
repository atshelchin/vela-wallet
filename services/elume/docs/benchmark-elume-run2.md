# Elume benchmark, run 2 (Round 7 UI)

Date: 2026-11-20 · scored with `docs/benchmark.md` §5 · working tree `feat/product`, dev server on localhost:5188, core of 20:35. Every `v7-*` screenshot was taken after the last code change.

## Method

- All 15 §5 requests were loaded with `/inspect#r=…`.
- Each request was given time to finish the whole report.
- The first viewport was captured at two sizes: 390×844 in zh and 1440×900 in en.
- W is the number of visible words on the ticket card. A run of one or two CJK characters counts as one word.
- I is the number of buttons and links on the card.
- This is a self-score from the screenshots, not the LLM judge.

**Points per answer:**

- 1: correct and on the first screen.
- 0.5: needs one click, or goes over the time budget.
- 0: anything else.

## Per request

| #   | Request              | W en / zh |  I  | Q1  | Q2  | Q3  | Q4  | Q5  | Score | Change since run 1                                                                                                                               |
| --- | -------------------- | :-------: | :-: | :-: | :-: | :-: | :-: | :-: | :---: | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | unlimited-approve    |  40 / 40  |  4  |  1  |  1  |  1  |  1  |  1  |   5   | The note is a plain left-aligned line.                                                                                                           |
| 2   | permit2-approve      |  41 / 40  |  4  |  1  |  1  |  1  |  1  |  1  | **5** | New "via Permit2 0x000000…C78BA3" line, taken from the transaction's `To` and that contract's check.                                             |
| 3   | uniswapx-order       |  67 / 68  |  8  |  1  |  1  |  1  |  1  |  1  |   5   | Give and Get are now aligned label–value rows.                                                                                                   |
| 4   | cow-hooks            |  71 / 66  |  8  |  1  |  1  |  1  |  1  |  1  | **5** | New "at CoW Protocol's settlement 0x9008D1…60ab41" line, taken from the verifying contract's check.                                              |
| 5   | eip7702              |  44 / 41  |  5  |  1  |  1  |  1  | 0.5 |  1  |  4.5  | —                                                                                                                                                |
| 6   | userop               |  33 / 35  |  5  |  1  |  1  |  1  |  1  | 0.5 |  4.5  | The EntryPoint refusal is still only counted; see the core table.                                                                                |
| 7   | safe-multisend       |  43 / 43  |  6  |  1  |  1  |  1  | 0.5 | 0.5 |   4   | The DELEGATECALL and a "moves now" line are still missing; see the core table.                                                                   |
| 8   | personal-sign (SIWE) |  20 / 18  |  2  |  1  |  1  |  1  |  0  |  1  |   4   | —                                                                                                                                                |
| 9   | U2 phishing spender  |  63 / 66  |  7  |  1  |  1  |  1  |  1  |  1  |   5   | —                                                                                                                                                |
| 10  | U5 amount + 1        |  26 / 26  |  3  |  0  |  0  |  0  |  1  | 0.5 |  1.5  | The core does not recognise the order.                                                                                                           |
| 11  | C3 hostile hook      |  90 / 86  |  9  |  1  |  1  |  1  |  1  |  1  |  4.5  | Correct, but W is over the budget. The new settlement line adds words.                                                                           |
| 12  | T2 not Permit2       |  27 / 27  |  3  |  1  |  1  |  1  |  1  | 0.5 |  4.5  | The note is still only counted; see the core table.                                                                                              |
| 13  | balancer-permit2     |  66 / 71  |  9  |  1  |  1  |  1  |  1  |  1  |   5   | —                                                                                                                                                |
| 14  | seaport (41 items)   |  69 / 81  |  6  | 0.5 |  0  | 0.5 |  1  |  1  | **3** | New "at Seaport 1.1" line. The offerer, collection names and total are still missing.                                                            |
| 15  | paraswap             |  67 / 70  |  9  |  1  |  1  |  1  |  1  |  1  |   5   | Pay / Get / At least / Quoted as aligned rows, with one `*` footnote. The note about its own terms now comes before the note about the contract. |

**Suite: 65.5 / 75 → 87.3 / 100.** Run 1 scored 84.7. Median W is 44 in en.

## Criteria (rubric §2)

| #                   | Criterion           | Run 1 |    Run 2    | Note                                                                                                                                              |
| ------------------- | ------------------- | :---: | :---------: | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1                  | First-screen load   |   3   |      3      | Median W is 44.                                                                                                                                   |
| C2                  | Action coverage     |   2   |      2      | 12 of 15 requests get a specific action.                                                                                                          |
| C3                  | Swap understanding  |   2   |      2      | 4 of 5: there is still no fee.                                                                                                                    |
| C4                  | Numeric readability |   2   |      2      | There is no fiat value.                                                                                                                           |
| C5                  | Counterparty        |   2   |      2      | Contracts are now named on the ticket for #2, #4, #14 and #15. Still missing: logo, interaction history, and age within one click.                |
| C6                  | Permission clarity  |   2   |      2      | There is no "how to revoke".                                                                                                                      |
| C7                  | Now vs later        |   3   |      3      | The caption appears once for each run of tickets of the same kind.                                                                                |
| C8                  | Risk signalling     |   2   |      2      | Notes sit on the ticket line they concern and are ordered: the item's own terms first, then its party's contract. They are not graded, by design. |
| **Understand fast** |                     |  18   | **18 / 24** |                                                                                                                                                   |
| C9–C15 (verify)     |                     |  17   | **17 / 21** | Unchanged. Profile "not answered" is now shown only inside the expanded card.                                                                     |

## First-screen answers that need core data (routing list)

| #   | Wanted on the ticket                                       | What the core gives today                                                                                                            | What it needs                                                                                                           |
| --- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| 6   | "Refused by the EntryPoint, then run without it" as a note | Only a gist gap titled "Validation"; the Send item's `notes` hold only "Upgradeable proxy".                                          | The core attaches that finding to the Send item's `notes`.                                                              |
| 7   | DELEGATECALL as a note                                     | A gist gap "DELEGATECALL to Safe's MultiSendCallOnly 1.4.1"; the Execute item's `notes` hold only "The nonce is already used".       | The core attaches the finding to the Execute item's `notes`.                                                            |
| 7   | "Moves now" line                                           | No NoMovement item and no gap starting "Whether assets move…"; the run's state is the gap "The Safe would not execute it as signed". | A NoMovement item, or a movement gap the UI can read.                                                                   |
| 12  | "not Permit2's canonical address" as a note                | The NoMovement item has no `notes`.                                                                                                  | The finding as a note on the NoMovement item.                                                                           |
| 14  | Offerer, collection names, total consideration             | Order items have `party: null` and no counter. Grouping is partial: 9 items, ×25 and ×9 among them.                                  | The offerer as a party (role `Sender`), collection names as identities, and the total consideration as the counter leg. |
| 8   | Sign-in nonce and issued-at                                | The SignIn item has no time fields.                                                                                                  | `until` / `usable_until`, and a nonce, on the item.                                                                     |
| 10  | Order with amount + 1                                      | Falls back to "Sign message at Permit2".                                                                                             | The order item, with its "cannot fill as signed" note.                                                                  |

## Timing (dev server, fresh page load, HTTP cache warm)

| Request           | First ticket (calldata level) | Settled ticket (`Gist.pending` empty) | Everything done |
| ----------------- | :---------------------------: | :-----------------------------------: | :-------------: |
| paraswap swap     |            0.28 s             |                 7.2 s                 |     19.4 s      |
| unlimited approve |            0.31 s             |                 6.5 s                 |      7.1 s      |

- Both stay under the thresholds: first ticket under 1 s, settled ticket under 10 s.
- The settled time is mostly the simulation's RPC rounds.
- The swap's last 12 s comes after the ticket has settled, so it does not hold the ticket. I believe it is the contract checks, compiling sources locally, but I did not profile it.
