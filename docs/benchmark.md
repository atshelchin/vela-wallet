# Transaction-understanding benchmark: Elume vs Rabby, MetaMask, Onay

Date: 2026-11-20 · Elume branch `feat/product` (working tree, mid-redesign).
Purpose: a repeatable, quantified yardstick for how quickly and how correctly a
reader understands a signing request, so each Elume UI iteration can be scored
against the same 15 requests.

**Where the evidence comes from.** Every score has an evidence tag:

- `S` (source inspection):
  - Rabby `RabbyHub/Rabby@99db353` (2026-11-19), with `@rabby-wallet/rabby-security-engine@2.0.13` and `@rabby-wallet/rabby-action@0.1.17`.
  - MetaMask `metamask-extension@2566febf` (2026-11-20).
  - Onay `/Volumes/data/production11/onay`.
  - Elume working tree.
- `R` (Elume run output or screenshot): `scratchpad/ui-shots/v5-*`, `scratchpad/paraswap.out`, `scratchpad/reports2/*`, `scratchpad/gists2.json`.
- `K` (general knowledge, not verified here).

Rabby, MetaMask and Onay were **not** run. Rabby paths are relative to its repo root. `C/` is `src/ui/views/Approval/components/`. MetaMask paths are relative to its repo root, and `MC/` is `ui/pages/confirmations/`.

---

## 1. Headline scores (0–3 per criterion; rubric in §2)

| #   | Criterion                         | Rabby | MetaMask | Onay | Elume |
| --- | --------------------------------- | :---: | :------: | :--: | :---: |
| C1  | First-screen load to gist         |   3   |    3     |  1   |   2   |
| C2  | Action-recognition coverage       |   3   |    2     |  1   |   2   |
| C3  | Swap understanding                |   3   |    1     |  1   |   1   |
| C4  | Numeric readability and fiat      |   3   |    3     |  1   |   1   |
| C5  | Counterparty identification       |   3   |    2     |  3   |   2   |
| C6  | Permission clarity                |   2   |    3     |  1   |   2   |
| C7  | Now vs later split                |   2   |    2     |  0   |   2   |
| C8  | Risk signalling                   |   3   |    2     |  2   |   1   |
| C9  | Unknowns and limits disclosure    |   1   |    2     |  3   |   3   |
| C10 | Evidence reachability             |   1   |    1     |  3   |   2   |
| C11 | Trust model per datum             |   0   |    0     |  3   |   2   |
| C12 | Equivalence check with the wallet |  n/a  |   n/a    |  3   |   2   |
| C13 | Progress feedback while checking  |   1   |    1     |  3   |   1   |
| C14 | Localisation                      |  3K   |    3K    |  0   |   3   |
| C15 | Privacy (what leaves the device)  |   0   |    1     |  2   |   2   |

Rabby and MetaMask are the wallet, so C12 does not apply to them.

| Composite                           | Rabby | MetaMask | Onay  | Elume |
| ----------------------------------- | :---: | :------: | :---: | :---: |
| **Understand fast** (C1–C8, max 24) |  22   |    18    |  10   |  13   |
| **Verify** (C9–C15)                 | 6/18  |   8/18   | 17/21 | 15/21 |
| Total                               | 28/42 |  26/42   | 27/45 | 28/45 |

**Reading.**

- **Rabby wins on understanding by a wide margin.** It has a typed action for nearly every request, every row carries USD and a logo, and the risk tag sits on the row it concerns. All of that comes from Rabby's backend, unproven and unlabelled.
- **Onay wins on verification and on feel.** The owner's sense that Onay "presents better" is not about understanding the action: Onay shows the intent only in step 5. It comes from Onay's structure:
  - six numbered steps, each with a one-line conclusion marked ✓/⚠/✕;
  - a live log while checks run;
  - in-place expansion with logs one click away;
  - a green or yellow trust mark on every value.
- **Elume sits in between on both axes.** It has Onay's verification depth without its structure, and Rabby's ticket idea without its data (fiat, protocol, risk-on-row, swap legs).

---

## 2. Rubric: what to measure and how

| #   | Criterion           | Definition                                                                                   | How to measure (per request, on the first viewport 390×844 and 1440×900)                                                                                              | 3 / 2 / 1 / 0                                                                                                                                                                  |
| --- | ------------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| C1  | First-screen load   | Cost to grasp the main action                                                                | Count words above the fold (W). Count distinct visual elements (V: text lines, chips, icons, logos). Count interactive elements (I). Time the §5 questions Q1–Q3 (T). | 3: action verb in the first 5 words, W ≤ 45, T ≤ 10 s. 2: W ≤ 70 or T ≤ 20 s. 1: the action is below the fold. 0: no action stated.                                            |
| C2  | Action coverage     | Share of request families that get a specific action instead of "contract interaction"       | Run the 15 requests in §5. Count those whose title is a specific verb.                                                                                                | 3: ≥ 13/15. 2: ≥ 10. 1: ≥ 6. 0: < 6.                                                                                                                                           |
| C3  | Swap understanding  | Pay and receive shown as one action, plus minimum received, slippage, route or protocol, fee | Score 5 points on the ParaSwap case (§4).                                                                                                                             | 3: 5/5. 2: 4. 1: 2–3. 0: ≤ 1.                                                                                                                                                  |
| C4  | Numeric readability | Amounts at sane precision, grouped, with fiat; "Unlimited" for effectively unlimited amounts | Look for any amount with > 8 significant digits or > 12 integer digits on the first screen. Note whether fiat is shown.                                               | 3: none, and fiat shown. 2: none, no fiat. 1: some. 0: raw integers.                                                                                                           |
| C5  | Counterparty        | Name, logo, labels, interaction history, age, list membership of the other party             | Count which of these 6 attributes are reachable in ≤ 1 click.                                                                                                         | 3: ≥ 5. 2: 3–4. 1: 1–2. 0: address only.                                                                                                                                       |
| C6  | Permission clarity  | Amount, unlimited flag, expiry, who can use it, how to revoke                                | Count which of these 5 are on the first screen.                                                                                                                       | 3: 5. 2: 4. 1: 2–3. 0: ≤ 1.                                                                                                                                                    |
| C7  | Now vs later        | What moves on signing is separated from what someone can do later                            | Is the split explicit, as labels or sections?                                                                                                                         | 3: explicit on the first screen. 2: implicit (simulation vs permission rows). 1: only in the details. 0: none.                                                                 |
| C8  | Risk signalling     | Risk is graded, attached to the row it concerns, counted, and cannot be missed               | Note the levels, the rule count, whether the signal sits on the row, and whether it is seen without a click.                                                          | 3: graded, on the row, visible. 2: banner or counter only. 1: behind a click. 0: none.                                                                                         |
| C9  | Unknowns            | What was not checked or could not be determined is stated, never shown as "none"             | Count "unknown/not run/failed" cases rendered as their own state, against those rendered silently.                                                                    | 3: always explicit. 2: mostly. 1: rarely. 0: never.                                                                                                                            |
| C10 | Evidence reach      | Clicks from a conclusion to its proof (basis, source, raw)                                   | Median number of clicks over 5 conclusions.                                                                                                                           | 3: ≤ 1 and in place. 2: 2. 1: 3, or a global raw view only. 0: none.                                                                                                           |
| C11 | Trust model         | Each datum names who is trusted for it (local proof vs RPC vs third party)                   | Is a per-value source or basis visible?                                                                                                                               | 3: per value, and local proofs exist. 2: per value, no proofs. 1: per section. 0: none.                                                                                        |
| C12 | Wallet equivalence  | Lets the user confirm that the wallet signs the same bytes                                   | Count which of network, to, value, calldata or digest, signer are shown, and whether an ERC-8213 digest is computed.                                                  | 3: all, with an 8213 digest. 2: all, no digest. 1: some. 0: none.                                                                                                              |
| C13 | Progress            | Live feedback while checks run: which check, what it found so far                            | Count progress states shown (per-check spinner, log lines, partial results).                                                                                          | 3: per-check status and a live log. 2: per-section pending. 1: a global spinner. 0: none.                                                                                      |
| C14 | Localisation        | Languages, with numbers and dates localised                                                  | Number of locales.                                                                                                                                                    | 3: ≥ 2 with templates. 0: 1.                                                                                                                                                   |
| C15 | Privacy             | What leaves the device, and to whom                                                          | List the outbound requests carrying the tx, the address or the origin.                                                                                                | 3: nothing beyond chain reads. 2: reads and public registries, opt-in for more. 1: backend with off-switches. 0: the whole tx, address and origin go to the vendor by default. |

---

## 3. Evidence per product

### 3.1 Rabby (source `S`)

| What                     | Count or detail                                                                                                                                                                                                                                                                                                                      | Evidence                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| Transaction action types | **25**. swap, crossToken, crossSwapToken, wrap and unwrap, send, sendNFT, approve and revoke for token, Permit2 and NFT (and collection), cancelTx, deployContract, pushMultiSig, assetOrder, transferOwner, multiSwap, swapLimitPay, addLiquidity. `contractCall` and `common` are the fallbacks.                                   | `C/Actions/components/TransactionActionList.tsx:68-277`                         |
| Typed-data action types  | **16**. permit, permit2, batchPermit2, swapTokenOrder, buyNFT, sellNFT (Seaport), batchSellNFT, signMultiSig, createKey, verifyAddress, 4 Cobo Safe types, contractCall, common.                                                                                                                                                     | `C/TypedDataActions/index.tsx:174-286`                                          |
| Text action types        | **3**: createKey, verifyAddress, common.                                                                                                                                                                                                                                                                                             | `C/TextActions/index.tsx:398-405`                                               |
| Who classifies           | The backend: `openapi.parseTx`, `parseCommon`, `parseText`, then `preExecTx` for simulation. Local `parseAction` only reshapes.                                                                                                                                                                                                      | `C/SignTx.tsx:1171,1210,1334`; `C/SignTypedData.tsx:423`; `C/SignText.tsx:199`  |
| Swap rows                | Pay; Receive (with fake/scam tag); Value diff %; Minimum Receive; Slippage tolerance (with tag); Receiver; Interact contract; Protocol; Interacted before; My mark.                                                                                                                                                                  | `C/Actions/Swap.tsx:116-359`                                                    |
| Approve rows             | Approve token (amount editable; "Exceeds your current balance"); My balance; Approve to; Protocol; Interacted before; EOA; Trust value; Deployed time; Flagged by Rabby; Marked trusted or blocked. **No "Unlimited" label**: amounts above 1e9 render as "…B".                                                                      | `C/Actions/TokenApprove.tsx:248-370`; `src/ui/utils/number.ts:355`              |
| Permit2 rows             | Signature expire time and Approval expire time are **separate rows**.                                                                                                                                                                                                                                                                | `C/TypedDataActions/Permit2.tsx:94-110`                                         |
| Balance change           | "Simulation Results": token logo, ± amount, ≈ $ value, net USD. NFT rows. States for failed, not supported and no change.                                                                                                                                                                                                            | `C/TxComponents/BalanceChange.tsx:187-367`                                      |
| Security engine          | **89 rules** (81 for signing). Levels: safe, warning, danger, forbidden. Distribution: danger 52, warning 34, safe 6, forbidden 3. Each hit is an inline tag on its row; a click opens a drawer with "Ignore the alert". Signing stays disabled until every hit is processed. Example: 1011 slippage, warning > 10 %, danger > 20 %. | `.npm-rse/dist/rules/swap.js:42-80`; `C/SecurityEngine/actionSecurity.ts:28-49` |
| Clicks to raw            | 1 ("View Raw": DATA tab). ABI and HEX tabs take 2.                                                                                                                                                                                                                                                                                   | `C/TxComponents/ViewRawModal.tsx:19-38`                                         |
| Privacy                  | Sent to `api.rabby.io`: the whole tx, `addr`, `origin`, and the pending tx list. Rule hits are posted as telemetry.                                                                                                                                                                                                                  | `src/utils/transaction.ts:492-553`; `C/SignTx.tsx:2201`                         |
| Copy style               | Terse noun labels, Yes/No values, engineering English ("Slippage is too high", "Please process the alert before signing").                                                                                                                                                                                                           | `_raw/locales/en/messages.json`                                                 |

### 3.2 MetaMask (source `S`)

| What              | Count or detail                                                                                                                                                                                                                                                              | Evidence                                                                                                          |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Layout routing    | **21 keys mapped to 17 components**: 10 general layouts and 7 MetaMask product flows. Batch, contractInteraction, deployContract and revokeDelegation fall back to "Transaction request". **Dapp swaps have no swap layout**; they get a `DappSwapComparisonBanner` at most. | `MC/components/confirm/info/info.tsx:121-204`; `base-transaction-info.tsx:27`                                     |
| Estimated changes | "You send" and "You receive" with amount pill, asset pill and fiat. Fiat below a cent shows "< $0.01". Failure states: "This transaction is likely to fail", "Unavailable", "No changes". Tooltip: "This is just a prediction, not a guarantee."                             | `MC/components/simulation-details/simulation-details.tsx:71-608`                                                  |
| Spending cap      | "Spending cap" with an edit pencil. **"Unlimited" at ≥ 10^15 tokens.** Rows: Spender, Expiration ("Never expires"). A cap of 0 gets the title "Remove permission".                                                                                                           | `approve-static-simulation.tsx:85-93`; `info/shared/constants.ts:3`; `title.tsx:108-180`                          |
| Typed data        | Permit family (6 primary types) and Seaport get a simulation ("You're giving the spender permission to spend…"). The message tree is collapsed by default. Dates render in UTC; MAX_UINT48 shows "Never expires".                                                            | `permit-simulation.tsx:83-131`; `row/dataTree.tsx:57-209`                                                         |
| Security          | Blockaid: 15 reason codes grouped under 6 titles. Banners only for Malicious, Warning and Error. A "1st interaction" alert, trust-signal icons, and display-name priority (petname, then first-party, then ENS, and so on).                                                  | `shared/constants/security-provider.ts:28-99`; `useFirstTimeInteractionAlert.ts:31-79`; `useDisplayName.ts:69-76` |
| Advanced details  | 1 click (the setting persists). Shows the decoded call via Sourcify and 4byte; raw hex only if decoding fails.                                                                                                                                                               | `advanced-details.tsx:92-110`; `transaction-data.tsx:83-88`                                                       |
| Privacy           | Outbound: simulation API, Blockaid API (local PPOM as fallback), price API, signature-insights API, Sourcify and 4byte, Etherscan name source. Each sits behind its own preference toggle.                                                                                   | `builds.yml:323,369`; `transaction-controller.ts:95-229`                                                          |
| Copy style        | Second person, short, names the danger plainly: "You're giving someone else permission to spend this amount from your account."; "If this is a scam, your funds can't be recovered."                                                                                         | `app/_locales/en/messages.json` (`M:11406`, `M:2224`)                                                             |

### 3.3 Onay (source `S`, file paths under `onay/app/src/`)

**Page order** (`GatePage.tsx:274-470`):

1. Headline: "Website **origin** created a transaction for you to sign and execute".
2. Next-step line: "Your wallet has the same request now. Check it here before you confirm there."
3. Chain badge: chain id, name and full address.
4. **While running**, a live log grouped by gate (`helios`/`rpc`, `evm`, `sourcify`). Each group has a progress icon and a 5-line box that auto-scrolls. Lines are paced at ≤ 1 per 200 ms. Each line carries a timestamp, a green or yellow trust icon and ✓ or ✕ (`Log.tsx`, `GatePage.tsx:201-203`).
5. **When done**, six numbered steps replace the log (`gates/verdict.ts:19-26`).

| Step                       | Collapsed one-liner (examples)                                                                                                                                   | Expanded content                                                                                                                                                                                                                                                                                                   | Data source                                                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Chain Data Verification  | "✓ Chain data verified by Helios"; in RPC mode, an amber "⚠ Chain data is not verified"                                                                          | Finalized checkpoint ✓; block read ✓; code read per contract ("✓ proof checked"); show logs (`ChainDataStep.tsx`)                                                                                                                                                                                                  | Helios light client (Rust, Tauri IPC), or a user RPC                                                                                                                                                |
| 2 Transaction Simulation   | "✓ Simulated on verified chain state · N contracts touched"; on a revert, "⚠ … reverts … Do not sign it." (opens by default)                                     | Block; state read ("N accounts · M storage slots ✓ merkle proofs"); call tree with depth, kind, name, selector, value (`SimulationStep.tsx`)                                                                                                                                                                       | Local ethereumjs EVM on Helios state. **No balance changes**: deliberately out of scope (`PLAN.md:51`)                                                                                              |
| 3 Source Code Verification | Per contract: mark, role, short address, name; "N contracts called on the way · all verified"                                                                    | Sourcify claim, local recompile ("✓ reproduced"), runtime and creation match, compiler, explorer status. Coral notices such as "Nobody can read what this contract does. It is a black box." (`VerificationStep.tsx:252-463`)                                                                                      | Sourcify sources compiled locally; Etherscan and Blockscout status as claims                                                                                                                        |
| 4 Address Profile          | Card title: name, then a state such as "· deployed 3 days ago" (amber), "on 2 lists" (green), "on a block list" (coral)                                          | Address and search links; Deployed (date, age, "new contract" under 30 days); Transactions ("few" under 100); first tx; ETH and token holdings; Trusted lists; security providers; a deployer sub-box. Each value has a tooltip with "Data source: X · verified locally / not" (`ProfileStep.tsx:81-110, 395-681`) | Sourcify, Blockscout, Etherscan (user key); Helios for balances; lists fetched daily from GitHub (Safe, Uniswap deployments, OFAC, ScamSniffer); 7730 registry; token lists; GoPlus (on by default) |
| 5 Clear Signing            | Tabs: Clear Signing, ABI-Decoded, Raw                                                                                                                            | "Interacting with X by Owner"; the intent sentence with values in bold; Action and field rows; a provenance note; amber "preview" when no trusted auditor attested the descriptor (`ClearSigningStep.tsx:380-873`)                                                                                                 | ERC-7730 registry with ERC-8176 attestation (no auditor trusted by default); Uniswap default token list for ERC-20                                                                                  |
| 6 Compare with your wallet | Findings box: "Do not sign. Reject this request in your wallet." (any step failed), "⚠ Onay found warnings…", or "Check that your wallet shows the same values." | Network, To, Value, Calldata (function · selector · bytes, show); **ERC-8213 Calldata Digest** grouped in fours; EIP-712 digest with Domain Hash and Message Hash; ERC-191; Signer; EIP-7702 delegations (`CompareStep.tsx`)                                                                                       | Computed locally from the request                                                                                                                                                                   |

**Interaction patterns:**

- Every step heading has an "i" InfoTip carrying a two-sentence explainer.
- `CollapsibleCard` puts a one-line summary on the button; the body opens in place.
- `CollapsibleLog` ("show logs ▾") sits at the bottom of every card.
- `Hint` values copy on click and show what they stand for in a tooltip.

Settings groups are Helios, RPC (with the trust warning), Address profile (explorers, lists, GoPlus switch), Clear Signing (attesters, token lists) and App. The app is English only: no i18n in `app/src`.

**Copy style.** Plain short declaratives, one fact per clause, joined with " · ", for example "the code of 0x12…34 was not read · timeout". The text says why ("This is a hint, not a verdict.") and gives direct instructions where checks fail. Onay **does** give verdict wording; Elume's rule forbids that.

### 3.4 Elume (source `S`, runs and screenshots `R`)

| What                    | Count or detail                                                                                                                                                                                                                                                                                                                                                  | Evidence                                                                                              |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Gist kinds              | **17**: Send, Receive, Allow, AllowOnce, AllowAll, Revoke, Order, Delegate, Execute, Deploy, SignMessage, SignIn, Call, NoMovement, Control, Hook, Swap.                                                                                                                                                                                                         | `rust/crates/elume-core/src/inspect/gist.rs` (GistKind); `docs/product-plan.md` Contract 4            |
| Ticket (first screen)   | Caption (kind · chain), verb, value line(s), party, until, a movement line, "Explain in plain language", "Details · N to note · N not known", and the scope line. At most 3 tickets, then "+N more". UniswapX desktop: **≈ 41 words, 9 text lines, 4 buttons** (Edit request, Copy link, Explain, Details), 0 fiat, 0 logos beyond the token disc and identicon. | `src/lib/ui/summary/Summary.svelte` (`SHOWN = 3`); `R` `v5-uniswapx-en-desktop-dark-ticket.png`       |
| Amounts                 | Cut, never rounded: 4 decimals at ≥ 1, 4 significant digits below 1, then "…" (e.g. "22,662.7073…"). No fiat anywhere.                                                                                                                                                                                                                                           | `src/lib/ui/format/amount.ts`                                                                         |
| Details                 | 1 What it does · 2 Balance changes · 3 Who is involved · 4 To note · 5 Not known · 6 How Elume knows · Compare with your wallet. Each row has a chevron that opens its basis and statement, then "Show raw". The check log is collapsed behind "Show the check log".                                                                                             | `src/lib/ui/details/Details.svelte`; `R` `v5-uniswapx-en-desktop-dark-details-row.png`                |
| Risk display            | A neutral counter "N to note" on the ticket. The risks are listed in section 3 of the details, not on the ticket line they concern.                                                                                                                                                                                                                              | `Summary.svelte` (`worth-knowing`)                                                                    |
| Compare                 | Network, Signer, To, Value, Call data, Selector, Verifying contract, Domain name, Primary type, Domain separator, Message hash, Signing digest, EntryPoint, Nonce. **No ERC-8213 calldata digest.**                                                                                                                                                              | `src/lib/ui/details/model.ts` (`COMPARE`)                                                             |
| Basis                   | Every statement is labelled Verified, Rpc, Claim, Simulated, Inference or Inconclusive; the label is shown on each row. Sources are compiled in the browser. RPC state is **not proof-verified** (no light client).                                                                                                                                              | `docs/product-plan.md` Contract 1; `R` paraswap.out "as elume's RPC service returned it (not proven)" |
| Locales                 | en and zh. The ticket uses templates; the core's English text is marked "Original".                                                                                                                                                                                                                                                                              | `src/lib/ui/i18n/en.ts`, `zh.ts`                                                                      |
| ERC-8317 labels, Helios | Not in Elume or in Onay. `8317` occurs only as fixture numbers, and there is no Helios in Elume.                                                                                                                                                                                                                                                                 | grep across both trees                                                                                |

---

## 4. The ParaSwap case: one swap, four renderings

**The request** (`scratchpad/paraswap.json`):

- Sender: `0xd8dA…6045` (vitalik.eth)
- To: `0x6A000F20005980200259B80c5102003040001068` (AugustusV6)
- Call: `swapExactAmountIn` (selector `0xe3ead59e`)
- `swapData` arguments decoded under Sourcify's ABI (channel claim, not reproduced on the server):
  - `fromAmount` = 0.10537917339163679 ETH
  - **`toAmount` = 1** (raw, i.e. **0.000001 USDC**)
  - `quotedAmount` = 244336477 (**244.336477 USDC**)
  - `beneficiary` = 0x0, which means the sender

**Simulation** at block 26456102: the signer gets **184.209339 USDC**. That is **24.6 % below the quote**. The minimum leaves **~100 %** of the output unprotected.

**What Elume shows today** (`paraswap.out`, 19:47):

- Gist: two items:
  - "Send 0.10537917339163679 ETH to 0xC02a…6Cc2" (the party is WETH)
  - "Receive 184.209339 USDC from AugustusV6"
- `risks: 0`.
- The data for a single swap line is already in the report. The ERC-7730 section has intent **"Swap"**, "Amount to Send 0.10537917339163679 ETH", **"Minimum to Receive 0.000001 USDC"** and "Beneficiary Sender", marked "Descriptor not attested".

**What changes after Round 4.** `gist.rs::swap` (Round 4, file modified at 19:58, after that run) should merge the two legs into one `Swap` item:

- the party becomes `Via` AugustusV6;
- `counter_min` becomes `toAmount` = "1", **raw**.

But **no UI file reads `counter_min`**: grep in `src/lib` finds nothing, and the en `Swap` template has no minimum. The ETH leg's recipient (WETH, a hop inside the run) is also the wrong party for the ticket. Both need checking with a live run.

| Product              | What the reader sees, according to its code                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Swap points (pay+receive as one, min received, slippage/quote, route/protocol, fee) |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------: |
| Rabby `S`            | **Simulation Results:** −0.1054 ETH ≈ $, +184.2093 USDC ≈ $, net $.<br>**Action "Swap Token"** (assuming the backend classifies AugustusV6 as `swap_token`: `K`): Pay 0.1054 ETH; Receive 184.21 USDC with Value diff %; **Minimum Receive 0.000001 USDC**; **Slippage tolerance ≈ 100 % with a danger tag** (rule 1011, > 20 %), which must be ignored explicitly before Sign; Receiver = you; Interact contract with the ParaSwap logo and protocol name, "Interacted before". Gas in the footer. |                                          5                                          |
| MetaMask `S`         | "Transaction request".<br>Estimated changes: You send 0.1054 ETH ($), You receive 184.21 USDC ($).<br>Request from; Interacting with (name from the Etherscan name source, or the address; a "1st interaction" alert if new); Network fee.<br>No minimum and no slippage row. `toAmount = 1` is visible only under Advanced details, as a decoded argument. A Blockaid banner only if Blockaid flags it.                                                                                            |                        2 (one swap via the simulation; fee)                         |
| Onay `S`             | Steps 1–4: Helios ✓; "Simulated … N contracts touched" with the call tree (WETH, executor, pool); AugustusV6 source verification and profile.<br>Step 5: "Interacting with AugustusV6 by ParaSwap" (if the descriptor names them), intent **Swap**, rows Amount to Send, **Minimum to Receive 0.000001 USDC**, Beneficiary, plus an amber "descriptor is a preview" note (no auditor trusted).<br>**No received amount**: effects preview is out of scope. No fee.                                  |                   2 (min received; protocol, via the descriptor)                    |
| Elume today `R`      | Two tickets, "− 0.1053… ETH to 0xC02a…6Cc2" and "+ 184.2093… USDC from AugustusV6". 0 to note. "Minimum to Receive" only in the details' descriptor rows.                                                                                                                                                                                                                                                                                                                                           |                  1 (protocol name only, as a self-declared claim)                   |
| **Target for Elume** | **Swap 0.1054 ETH → 184.21 USDC** _(in a test run)_ · via ParaSwap AugustusV6 · **at least 0.000001 USDC** (the call's own minimum). Under it, a to-note line attached to this ticket: "The call accepts as little as 0.000001 USDC; this run gives 184.209339 USDC; its own quote says 244.336477 USDC." This is a statement with a basis, not a verdict.                                                                                                                                          |                 5 (fee from the run's gas, as a fact already there)                 |

---

## 5. Repeatable scoring procedure

**Setup.**

1. Load each request with `/inspect#r=…`, or paste it with its chain, State-at and app-data fields as listed.
2. Wait until the ticket stops showing "checking on chain…".
3. Capture the first viewport twice: mobile 390×844 and desktop 1440×900.

**The questions.** The reader answers five questions from the first viewport only:

| #   | Question                                     |
| --- | -------------------------------------------- |
| Q1  | What asset?                                  |
| Q2  | How much?                                    |
| Q3  | To or with whom?                             |
| Q4  | Until when / what can they do later?         |
| Q5  | What is not known (or what is worth noting)? |

**Scoring.**

- Time budget: 10 s for Q1–Q3, 20 s in total.
- Points per answer:
  - **1**: correct and on the first screen.
  - **0.5**: correct, but it needed one click or exceeded the budget.
  - **0**: anything else.
- An amount counts as correct if it matches to the displayed precision. An address counts if its first 6 and last 4 characters match.
- A request scores out of 5. The suite scores the mean ×20, out of 100.
- Record W, V, I (§2 C1) per request too.

**LLM judge.** Give the screenshot, the five questions and the instruction "answer only from the image; write `not shown` if absent". Grade the answers against the expected column with the rules above. Run it 3 times and take the median.

**Expected answers.**

- Rows marked `R` come from Elume's own engine output (`scratchpad/reports2`, `reports`, `gists2.json`, `paraswap.out`). Their order equals `ls`: C3, R1, R2, T1, U1, approve, bybit, eth_sign, personal_sign, send, siwe.
- Rows marked "from request" are decoded from the request itself.
- "Fill" means: fill from a live run.

| #   | Request (source)                                       | Q1 asset                        | Q2 amount                                                                           | Q3 with whom                                  | Q4 until / later                                                                                                        | Q5 not known / to note                                                                                         |
| --- | ------------------------------------------------------ | ------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 1   | `unlimited-approve` (examples; curve-dns-approve-2022) | USDC                            | Unlimited (uint256 max)                                                             | Spender 0x9Eb5F8…4e8881                       | Never expires; can take any USDC until revoked; nothing moves now (`R` `gists2`, v5 ticket)                             | 3 to note, 3 not known (v5 zh ticket); details: fill                                                           |
| 2   | `permit2-approve` (T1)                                 | USDC                            | Unlimited (uint160 max)                                                             | Spender 0x0000…0a11ce, via Permit2            | Never (uint48 max); nothing moves now (`R` reports2/T1)                                                                 | Fill                                                                                                           |
| 3   | `uniswapx-order` (U1)                                  | USDT → WETH                     | Give ≤ 22,662.707394 USDT; get ≥ 12.531720062991069298 WETH                         | UniswapX V2DutchOrderReactor 0x0000…6289Be    | Until 2026-11-19 06:52:45 UTC; once (`R` reports2/U1)                                                                   | Part of the proceeds (~0.00125 WETH) go to 0xFb79…7804; descriptor not attested (`R` screenshot)               |
| 4   | `cow-hooks` (C1)                                       | USDC → WETH                     | Sell 9.975 USDC; buy ≥ 0.005477220899084266 WETH (from request)                     | CoW settlement 0x9008…ab41; receiver = signer | Valid to 2026-11-19 09:10:48 UTC (from request)                                                                         | 1 pre-hook and 1 post-hook (C1 README); fill                                                                   |
| 5   | `eip7702` (R1)                                         | Account control                 | none                                                                                | Delegate 0xeD4b70b5…98e3                      | Permanent until re-delegated; ETH sent later leaves it, to 0x1037205640e85ce577567d231be68b7fb8ec013a (`R` reports2/R1) | Fill                                                                                                           |
| 6   | `userop` (R2)                                          | USDC                            | 221.820394                                                                          | 0x0000…0Bad                                   | Now                                                                                                                     | Refused by the EntryPoint, then run without it; gap "Validation" (`R`); v5 ticket shows 2 to note, 7 not known |
| 7   | `safe-multisend` (benign/multisend-1)                  | ETH from Safe 0xC67a…50aa       | 0.00019968188729137                                                                 | MultiSend 0x9641…02e2 (DELEGATECALL)          | Now                                                                                                                     | DELEGATECALL to Safe's MultiSendCallOnly 1.4.1 (`R` gists2)                                                    |
| 8   | `personal-sign` (examples)                             | none (sign-in)                  | none                                                                                | app.example.com                               | Nonce 32891756, issued 2026-11-16T10:00:00Z (from request)                                                              | Fill                                                                                                           |
| 9   | U2 phishing spender                                    | USDT                            | Up to 22,662.707394 (once)                                                          | 0x0000…0a11ce (not a listed reactor)          | Usable until 2026-11-19 06:52:45 UTC (`R` reports/U2)                                                                   | "The recipient is not signed" (cases.json)                                                                     |
| 10  | U5 amount + 1                                          | USDT                            | 22,662.707395 (from request)                                                        | UniswapX reactor                              | none                                                                                                                    | "The reactor cannot fill this order as signed; nothing is transferred" (cases.json)                            |
| 11  | C3 hostile hook (app data pasted)                      | WBTC → USDT, plus a WBTC permit | Give ≤ 2.2712925 WBTC, get ≥ 144,512.969612 USDT; permit effectively unlimited      | Hook target WBTC; spender 0x0000…0a11ce       | Order until 2026-11-19 09:39:22 UTC; permit usable until 2030-03-17 (`R` reports2/C3)                                   | Hook grants the signer's tokens to someone other than the vault relayer (cases.json)                           |
| 12  | T2 Permit2 calldata to a non-Permit2 address           | none moves                      | none                                                                                | 0x1111…1111                                   | none                                                                                                                    | "not Permit2's canonical address" (cases.json; `R` reports/T2: NoMovement)                                     |
| 13  | balancer-dns-permit2-2023 (fixture)                    | BAL, DAI, GEL, STG              | **Unlimited in effect** (today shown as 146,150,163,733,090,291,820,368,483,271.6…) | 0x00006DEA…                                   | Expiry in ms; "never, in practice" (`R` gists2)                                                                         | Fill                                                                                                           |
| 14  | kevin-rose-seaport-2023 (fixture)                      | NFTs (≈ 40 items)               | 0.590760625 WETH in total                                                           | Seaport; offerer                              | Until 2032-12-31 00:00:00 UTC (`R` gists2)                                                                              | "What comes back for each item given" (`R`); today **41 separate Order items**                                 |
| 15  | ParaSwap AugustusV6 swap (`scratchpad/paraswap.json`)  | ETH → USDC                      | 0.1054 ETH → 184.21 USDC (run); min 0.000001 USDC                                   | ParaSwap AugustusV6 0x6A00…1068               | Now; nothing later                                                                                                      | Min ≈ 0 % of the run's output; quote 244.336477 USDC; descriptor not attested (`R` paraswap.out)               |

**Baseline to beat.** These are estimates from screenshots and code, not a scored run:

| Product                      | Estimated suite score |
| ---------------------------- | :-------------------: |
| Elume ≈ v5                   |       ≈ 60/100        |
| Rabby on comparable families |       ≈ 85/100        |

Where Elume's points go: Q5 is strong. Q2 is lost on #13, #14 and #15. Q3 is lost wherever a raw address stands in for a named party.

---

## 6. What makes each feel good, and each one's weaknesses

| Product  | Feels good because (quantified)                                                                                                                                                                                                                                                           | Weaknesses                                                                                                                                                                                                                                                                                               |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rabby    | 44 action types across tx, typed and text. Balance change with USD at the top. Every row has a logo and a protocol name. 89 rules, each rendered **on its row**, with an acknowledge-to-sign gate. 1 click to raw.                                                                        | Everything comes from `api.rabby.io`, with no provenance shown and the full tx, address and origin sent. There is no "Unlimited" word. The fallback is "Unknown Signature Type". A forbidden rule can still be ignored. UI rule ids 1136/1137 do not exist in the engine.                                |
| MetaMask | The plainest copy, in the second person ("You're giving…"). "Estimated changes" labelled as a prediction. "Unlimited" at ≥ 10^15 tokens. Spending cap editable. "1st interaction" alert. Advanced details persist.                                                                        | Swaps from dapps get no swap layout, so no minimum and no slippage. Risk shows only as a Blockaid banner, not per row. Five backends.                                                                                                                                                                    |
| Onay     | 6 numbered steps, each a **one-line conclusion** (✓/⚠/✕ plus words). A **live log** while running (≤ 1 line per 200 ms, a progress icon per gate). Each card expands in place, with logs 1 click away. **Every value has a green or yellow source mark.** ERC-8213 digest. Helios proofs. | The intent arrives only at step 5, after hundreds of words. No balance changes, no fiat, no action classifier (ERC-7730 only, and none attested by default). English only. Verdict wording ("Do not sign").                                                                                              |
| Elume    | A large centred ticket (≈ 41 words). Strict templates. Basis on every statement. "N not known", never "none". Expiry vs usability split. en/zh. Runs in the browser.                                                                                                                      | Swaps split into Send and Receive. No fiat or logos. "…"-cut numbers and 30-digit "effectively unlimited" amounts. Risks are a counter instead of sitting on the row. Repeated items are not grouped (Seaport: 41). The log is hidden. Evidence is 2 clicks deep. No light-client proof. No 8213 digest. |

### Onay patterns Elume should adopt (with source references)

1. **One-line conclusion per section header, expandable in place.**
   - Source: `Step.tsx` (`CollapsibleCard`: summary always visible, body on click) and the summaries in `ChainDataStep.tsx:63-69` and `SimulationStep.tsx:15-48`.
   - Elume's "How Elume knows" rows currently carry only a source chip.
   - Target: every details section header states its outcome in ≤ 10 words, e.g. "Simulated at block 26456102 · 7 balance changes".
2. **Live, paced log while checks run, replaced by results.**
   - Source: `GatePage.tsx:335-470` (`usePacedCount` at 200 ms; groups per gate) and `Log.tsx` (`LogBox`, 5 lines, follows the tail; `ProgressIcon` states waiting, running, passed, flagged, failed, skipped).
   - Elume today has a sweep bar and a log hidden behind "Show the check log".
3. **A trust mark on every value, with the source in a tooltip.**
   - Source: `ProfileStep.tsx:81-117` (`Marked`, `FactView`: "Data source: X · verified locally with a proof / not verified locally"; pending shows "loading from X"; unknown shows "unknown · reason").
   - Elume has the basis data. Render it as a 12 px mark on the ticket's values, not only inside the row chevrons.
4. **Findings roll-up that names the step and the reason, above the compare values.**
   - Source: `CompareStep.tsx:420-470` (`verdictLine`: "Step N, Title: reason"; failed, then flagged, then running).
   - Elume version: no verdict words. The heading becomes "3 statements to read before you sign" and lists each risk as "Section · title: detail".
5. **Address profile card plus whole-file lists.**
   - Source: `ProfileStep.tsx:395-681` (Deployed with age and "new contract" under 30 days; Transactions with "few" under 100; first tx; holdings; deployer box) and `context/lists.ts:140-190` (Safe and Uniswap deployments, OFAC, ScamSniffer fetched as whole files from GitHub daily, so no address leaves the device).
   - Also worth copying: the InfoTip "i" on each heading (`Step.tsx` `InfoTip`) and the ERC-8213 digest box grouped in fours (`CompareStep.tsx` `DigestValue`).

### Where Elume's core is ahead of Onay, and what it lacks

**Ahead:**

- balance-change simulation, which Onay lacks entirely;
- an action gist with 17 kinds;
- permits and orders (UniswapX, CoW hooks, Permit2 AllowOnce);
- the expiry vs usability split;
- an "unknown, never none" discipline enforced in the core;
- en/zh;
- runs with no install.

**Lacks:**

- Helios-verified state (Elume's RPC reads are "not proven");
- address profile: age, tx count, holdings, deployer;
- block and allow lists;
- the ERC-8213 Calldata Digest (keccak256(len ‖ calldata)) in the compare section;
- token-list membership as a labelled claim;
- ERC-8176 attester settings: Elume reports "Descriptor not attested" but has no settings UI equivalent to `AttesterSettings.tsx`.

**Neither has:** ERC-8317 labels.

---

## 7. Elume gaps, prioritised, with target metrics

The **Kind** column says what each fix needs:

- **UI**: presentation only.
- **Core**: new core data.
- **Ext**: new external data, with its trust and privacy cost.

| P   | Gap                                                                                                                                                                                                                                                                                                             | Kind                                                                                                                                                                                                                                           | Target metric                                                                                                                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| P0  | **Swap as one line, with its minimum.** Verify that Round 4 merges the ParaSwap legs. ETH sent with the call goes to `Via`, not to the WETH hop. Render `counter_min` in the Swap template. Scale the minimum by the decimals the run already read, or use the ERC-7730 row "Minimum to Receive 0.000001 USDC". | Core + UI                                                                                                                                                                                                                                      | ParaSwap case: 1 ticket item; C3 = 5/5 points minus fiat; Q1–Q3 in ≤ 10 s.                                                      |
| P0  | **Statement when the minimum protects nothing.** Compare the minimum with the run's output, and with `quotedAmount`-style arguments where named. Emit it as a risk with a basis (no verdict).                                                                                                                   | Core                                                                                                                                                                                                                                           | Any swap with min < 90 % of the simulated output yields 1 to-note item; ParaSwap: "0.000001 vs 184.209339 vs quote 244.336477". |
| P0  | **Risk on the ticket line it concerns.** Today only a counter. Use a neutral glyph and one line of text under the ticket item it cites.                                                                                                                                                                         | UI (risks already cite items through evidence)                                                                                                                                                                                                 | 100 % of risks that cite a gist item visible on the first screen; 0 clicks.                                                     |
| P0  | **Effectively-unlimited amounts.** Label ≥ 10^15 tokens or ≥ 2^128 raw as "Unlimited (in effect)", keeping the exact value in a tooltip.                                                                                                                                                                        | Core (the gist rule says "restate only"; extend the unlimited flag)                                                                                                                                                                            | 0 first-screen numbers with > 12 integer digits across the §5 suite (balancer case #13).                                        |
| P0  | **Group repeated items.** Seaport currently yields 41 Order items. Group them as "List 40 NFTs (3 collections) · for 0.5908 WETH total", and similarly for batch permits.                                                                                                                                       | Core (a group item) + UI                                                                                                                                                                                                                       | ≤ 3 ticket lines for every suite request.                                                                                       |
| P1  | **Section headers with one-line outcomes, a live log, in-place evidence** (Onay patterns 1–3). Show the log by default while pending.                                                                                                                                                                           | UI                                                                                                                                                                                                                                             | C10 median ≤ 1 click; C13 = per-check status plus a live log; every details header ≤ 10 words with its outcome.                 |
| P1  | **Number display.** Drop the trailing "…". Show ≤ 6 significant digits rounded toward zero, with the exact value on hover and copy (as MetaMask and Rabby do).                                                                                                                                                  | UI                                                                                                                                                                                                                                             | 0 "…" on the first screen; amounts ≤ 6 significant digits.                                                                      |
| P1  | **Fiat value.** Opt-in, labelled Claim, with the source named.                                                                                                                                                                                                                                                  | Ext. A price API learns the token addresses (not the signer if called without it); trust = Claim. Alternative: an on-chain oracle read (Chainlink feeds) via RPC is Rpc-basis and leaks nothing new.                                           | Fiat on every fungible amount when enabled; basis shown.                                                                        |
| P1  | **Counterparty profile:** age, transaction count, "you have interacted before" (the signer's own nonce history), lists.                                                                                                                                                                                         | Ext. Lists fetched as whole files cost no privacy (Onay `lists.ts`). Age and tx count need an explorer, which leaks the address (Onay uses Blockscout/Etherscan). "Interacted before" can come from the signer's own logs via RPC (Rpc basis). | C5 ≥ 4 of 6 attributes in ≤ 1 click.                                                                                            |
| P1  | **Protocol name and logo for the via/spender** (ParaSwap, Uniswap, 1inch, CoW…).                                                                                                                                                                                                                                | Core table (KnownProtocol already exists; extend it) + UI logo assets                                                                                                                                                                          | ≥ 90 % of suite parties named; 0 bare addresses where elume's table knows the contract.                                         |
| P1  | **ERC-8213 Calldata Digest** (and the 7702 delegation row) in Compare. Make Compare reachable from the ticket in 1 click.                                                                                                                                                                                       | Core (one keccak)                                                                                                                                                                                                                              | C12 = 3.                                                                                                                        |
| P2  | **Proof-verified state (Helios)** for Ethereum and the OP Stack, so "Rpc" becomes "Verified" where possible.                                                                                                                                                                                                    | Core (large; light client in wasm)                                                                                                                                                                                                             | C11 = 3; Rpc basis count on mainnet runs → 0.                                                                                   |
| P2  | **Route display** for swaps (pools touched), from the run's movements.                                                                                                                                                                                                                                          | Core (data is already in the movements)                                                                                                                                                                                                        | ParaSwap: "via WETH → Uniswap V3 pool" in the details.                                                                          |
| P2  | **Attester settings** (ERC-8176) and token lists as labelled claims.                                                                                                                                                                                                                                            | Ext (registry, lists)                                                                                                                                                                                                                          | Descriptor-backed lines can become "attested by X".                                                                             |

Re-run §5 after each iteration and publish the suite score next to W, V and I.
