# Elume benchmark, run 1 (Round 6 UI)

Date: 2026-11-20 · scored with `docs/benchmark.md` §5 · working tree `feat/product`, dev server, core of 20:35.

**How the scores were taken**

- All 15 requests of §5 were loaded through `/inspect#r=…`.
- The scorer waited for the whole report to finish, not only the ticket.
- First viewports were captured at 390×844 in zh and 1440×900 in en: `scratchpad/ui-shots/v6-NN-*`.
- W counts the visible words on the ticket card. It excludes screen-reader-only text. A run of 1–2 CJK characters counts as one word.
- I counts the buttons and links on the card.
- The answers come from the screenshots and the card text. This is a self-score, not the LLM judge; the judge pass is still to do.

**Caveat on the screenshots.** The zh screenshots were taken before the last two UI changes: the "now / later" caption on each ticket line, and the swap's minimum and quote rows in Details. Only `v6-01-…-zh-mobile-ticket.png` shows the caption. The scores below assume both changes.

**Score rule**

- 1: correct and on the first screen.
- 0.5: correct but needs one click, or over the time budget.
- 0: anything else.

## Per request

| #   | Request              | W (en / zh) |  I  | Q1 asset | Q2 amount | Q3 with whom | Q4 until / later | Q5 not known / note | Score | What the first screen shows (en)                                                                                                                                                                                                 |
| --- | -------------------- | :---------: | :-: | :------: | :-------: | :----------: | :--------------: | :-----------------: | :---: | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | unlimited-approve    |   38 / 40   |  4  |    1     |     1     |      1       |        1         |          1          |   5   | Allowed afterwards · Approve · Unlimited USDC · to 0x9Eb5F8…4e8881 · Never expires · ● Upgradeable proxy · Nothing leaves your wallet now · Details · 2 to note · 3 not known                                                    |
| 2   | permit2-approve      |   36 / 35   |  3  |    1     |     1     |     0.5      |        1         |          1          |  4.5  | Approve · Unlimited USDC · to 0x000000…0A11cE · Never expires. Permit2 (the called contract) is not on the ticket; it is under "Who is involved".                                                                                |
| 3   | uniswapx-order       |   65 / 66   |  8  |    1     |     1     |      1       |        1         |          1          |   5   | Trade · Give up to 22,662.7 USDT · Get at least 12.5317 WETH · to UniswapX's V2DutchOrderReactor · until 19 Nov · ● Part of the proceeds go to another address · ● Permit2 cannot move this token yet · +2 more                  |
| 4   | cow-hooks            |   64 / 59   |  7  |    1     |     1     |      0       |        1         |          1          |   4   | Trade 9.975 USDC → ≥ 0.00547722 WETH · until 19 Nov · ● Already expired · two hook lines. **The settlement contract is not named.**                                                                                              |
| 5   | eip7702              |   42 / 39   |  5  |    1     |     1     |      1       |       0.5        |          1          |  4.5  | Hand over account control · to 0xeD4b70…8798E3 · ● No verified sources · Hand over control · to 0x103720…eC013A · Nothing leaves your wallet now. "ETH sent later leaves it" is under To note, one click away.                   |
| 6   | userop               |   31 / 32   |  5  |    1     |     1     |      1       |        1         |         0.5         |  4.5  | Send − 221.82 USDC · to 0x000000…000Bad · ● Upgradeable proxy. **"Refused by the EntryPoint, then run without it" is only a count (7 not known).**                                                                               |
| 7   | safe-multisend       |   41 / 40   |  6  |    1     |     1     |      1       |       0.5        |         0.5         |   4   | Run 0.000199681 ETH · at Safe's MultiSendCallOnly 1.4.1 · from account 0xC67aAD… · ● The nonce is already used. **The DELEGATECALL is not a ticket note**, and there is no "now" line.                                           |
| 8   | personal-sign (SIWE) |   20 / 18   |  2  |    1     |     1     |      1       |        0         |          1          |   4   | Sign in · at app.example.com. **The nonce and issued-at are not on the ticket.**                                                                                                                                                 |
| 9   | U2 phishing spender  |   61 / 64   |  7  |    1     |     1     |      1       |        1         |          1          |   5   | Approve once · up to 22,662.7 USDT · to 0x000000…0A11cE · usable until 19 Nov · ● The recipient is not signed · ● not a reactor elume lists · +4 more                                                                            |
| 10  | U5 amount + 1        |   26 / 26   |  3  |    0     |     0     |      0       |        1         |         0.5         |  1.5  | **Sign message · at Permit2.** The order is not recognised (a core gist gap): no asset, amount or reactor. "The reactor cannot fill this order" is only a count.                                                                 |
| 11  | C3 hostile hook      |   81 / 77   |  8  |    1     |     1     |      1       |        1         |          1          |  4.5  | Trade 2.27129 WBTC → ≥ 144,512.96 USDT · hook: Approve Unlimited 0x2260FA…, to 0x000000…0A11cE, Never expires · ● A hook grants or sends the signer's tokens… Correct, but W > 70, so over the time budget (−0.5).               |
| 12  | T2 not Permit2       |   27 / 27   |  3  |    1     |     1     |      1       |        1         |         0.5         |  4.5  | Nothing moves · at 0x111111…111111 (new this round, from the request's To). "not Permit2's canonical address" is only a count.                                                                                                   |
| 13  | balancer-permit2     |   64 / 69   |  9  |    1     |     1     |      1       |        1         |          1          |   5   | Approve Unlimited BAL / DAI / GEL (+1 more) · to 0x00006D…570000 · Never expires · ● Unlimited Permit2 allowance · ● The allowance never expires. Each note is said once, not per line.                                          |
| 14  | seaport (41 items)   |   63 / 75   |  5  |   0.5    |     0     |      0       |        1         |          1          |  2.5  | Trade · Give 0xd4e407…197782 #352 · Trade ×25 · Trade · +6 more · ● Almost nothing comes back to the offerer. **No collection names, no total WETH, no Seaport or offerer.**                                                     |
| 15  | paraswap             |   61 / 66   |  9  |    1     |     1     |      1       |        1         |          1          |   5   | On signing · Swap 0.105379 ETH → 183.03 USDC · as simulated on current state · At least 0.000001 USDC · Quoted 244.336 USDC · via AugustusV6 0x6A000F…001068 · ● Proxy readings disagree · ● Accepts less than this run returned |

**Suite: 63.5 / 75 → 84.7 / 100.** The estimate for v5 was ≈ 60; Rabby's estimate on comparable families is ≈ 85.

Median W: 42 (en), 40 (zh).

## Criteria C1–C15 (rubric §2)

| #                   | Criterion           |   v5   |    Run 1    | Why                                                                                                                                                                                                                     |
| ------------------- | ------------------- | :----: | :---------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1                  | First-screen load   |   2    |    **3**    | The action word comes within the first 5 words. Median W is 42 (≤ 45). One caption line, no inline labels.                                                                                                              |
| C2                  | Action coverage     |   2    |      2      | 12 of 15 get a specific verb. Generic: #7 "Run", #10 "Sign message" (a UniswapX order not recognised), #12 "Nothing moves". 13 are needed for a 3.                                                                      |
| C3                  | Swap understanding  |   1    |    **2**    | Pay and receive as one ✓, minimum ✓, quote and "accepts less than this run" ✓, protocol (AugustusV6) ✓. **Fee ✗.** 4/5.                                                                                                 |
| C4                  | Numeric readability |   1    |    **2**    | At most 6 significant digits, truncated; dotted underline, tap for the exact value; "Unlimited" when effectively unlimited. **No fiat.**                                                                                |
| C5                  | Counterparty        |   2    |      2      | Within 1 click: name with its source mark, labels (role, "an address Elume lists", "contract's own name") and list membership. Logo ✗. History ✗. Age needs 2–3 clicks (profile rows in Details).                       |
| C6                  | Permission clarity  |   2    |      2      | Amount, unlimited, expiry (or "usable until") and who are on the first screen. **How to revoke ✗.**                                                                                                                     |
| C7                  | Now vs later        |   2    |    **3**    | Explicit on the first screen: "On signing" / "Allowed afterwards" above each ticket line, plus the "Nothing leaves your wallet now" line.                                                                               |
| C8                  | Risk signalling     |   1    |    **2**    | The core's notes sit on the ticket line they concern, visible with 0 clicks (at most 2 per line, then "+N more to note"), and are counted in the Details row. **Not graded, by design**: Elume gives no verdict levels. |
| **Understand fast** |                     | **13** | **18 / 24** |                                                                                                                                                                                                                         |
| C9                  | Unknowns            |   3    |      3      | "N not known", never 0 while checking. A grouped row for the general limits of a simulation.                                                                                                                            |
| C10                 | Evidence reach      |   2    |      2      | Notes and details rows: 1 click, in place. From a ticket value to its basis: 3 clicks (Details, section, row).                                                                                                          |
| C11                 | Trust model         |   2    |    **3**    | Every Details row ends in a basis dot and word. "Source reproduced here" exists as a local proof.                                                                                                                       |
| C12                 | Wallet equivalence  |   2    |      2      | Compare shows network, signer, to, value, calldata size, selector, domain separator, message hash and the signing digest where the core states them. **No ERC-8213 calldata digest.**                                   |
| C13                 | Progress            |   1    |    **2**    | The ticket bar follows `gist.pending`. Details has the timestamped log while checks run, which folds to "Show the check log". It is not on the first screen, so it is not a 3.                                          |
| C14                 | Localisation        |   3    |      3      | en/zh, including the core's titles (every static title and the value-only dynamic patterns).                                                                                                                            |
| C15                 | Privacy             |   2    |      2      | Unchanged.                                                                                                                                                                                                              |
| **Verify** (C9–C15) |                     |   15   | **17 / 21** |                                                                                                                                                                                                                         |

**Target ≥ 20 on "understand fast": not reached (18).** The 6 missing points:

- **C2 needs one more specific verb (+1, core).** #10 must be recognised as an order, or #7's Safe execution must get a specific action.
- **C3 needs the fee (+1, core + UI).** The fee could come from the run's gas used × base fee. The base fee is a fact of the block, but the core does not state an ETH fee today.
- **C4 needs fiat (+1, external data).** It needs a price source, opt-in, labelled Claim. The alternative is a Chainlink feed read over RPC.
- **C5 needs a logo and "interacted before" (+1).** The logo needs logo assets for known protocols. "Interacted before" needs the signer's own history, an explorer call that leaks the address.
- **C6 needs "how to revoke" (+1, core statement).** The core states "until revoked"; the ticket could restate it if the core gives the revoke route as data.
- **C8 needs grading (+1).** This conflicts with Elume's no-verdict rule and is left to the owner.

## Questions not answerable from the first screen within the budget

Each item lists the request, the question, what is missing, and the fix.

- **#2 Q3: the called contract (Permit2).**
  - **Status:** open. Its name is under "Who is involved".
  - **Fix:** show a `via` line on Allow items when the gist names the token's spender through a contract. Needs `party.via` or a second party from the core.
- **#4 Q3: the CoW settlement contract.**
  - **Status:** open.
  - **Fix (core):** give the order item a party (role `Verifier`) for the settlement contract.
- **#5 Q4: "ETH sent later leaves it".**
  - **Status:** it is a note, but it sits under To note, not on the delegate's line.
  - **Fix (core):** attach that finding to the Delegate item's `notes`.
- **#6 Q5: "Refused by the EntryPoint, then run without it".**
  - **Status:** an unknown, so only counted.
  - **Fix (core):** attach it to the Send item's notes, or make it a gap the ticket shows.
- **#7 Q4/Q5: DELEGATECALL; whether assets move now.**
  - **Status:** open.
  - **Fix (core):** add a note on the Execute item ("DELEGATECALL to …"). The "now" line needs a gist gap or a NoMovement.
- **#8 Q4: SIWE nonce and issued-at.**
  - **Status:** open.
  - **Fix (core):** add `until`/`usable_until` and a nonce field to the SignIn item. The UI would then show "issued 16 Nov 10:00 · nonce 32891756".
- **#10 Q1–Q3: the order is not recognised.**
  - **Status:** open (core).
  - **Fix:** with the amount + 1, the core falls back to "Sign message at Permit2". It should still emit the order item, with the "cannot fill as signed" note.
- **#12 Q5: "not Permit2's canonical address".**
  - **Status:** only a count.
  - **Fix (core):** attach it as a note on the NoMovement item.
- **#14 Q1–Q3: NFT collections, total consideration, Seaport and offerer.**
  - **Status:** open (core grouping).
  - **Fix:** group the 41 items by collection with names and a total ("List 40 NFTs · 3 collections · for 0.5908 WETH total"), and name Seaport as the party.
- **#11 time budget: W = 81.**
  - **Status:** correct but long, because three items carry hook captions.
  - **Fix:** collapse hook lines into one "Via hooks: Run a call ×1, Approve Unlimited WBTC to 0x…0A11cE".

### Fix pass done in this round (UI)

- **#9:** "usable until" is shown when the item has no expiry of its own. Q4 0 → 1.
- **#12:** a "Nothing moves" ticket names the called contract from the request's `To`. Q3 0 → 1.
- **#13, #11:** a note already said under an earlier ticket line is not repeated. At most 2 notes per line, then "+N more to note". W 76 → 64 on #13.
- **#15:**
  - the Swap shows its quote line and the minimum, with "unit assumed";
  - the new title "Accepts less than this run returned" is translated;
  - the Details rows show the exact minimum and quote.
- **All:** an explicit "On signing / Allowed afterwards" caption (C7 2 → 3).
