# English (en) — Elume style guide

Research date: 2026-11-22. English is the **source locale**. It is the shell every other locale is
written from, by _meaning_, not word by word. This guide therefore has two readers:

- English writers: how to write the shell.
- Writers of every other locale: what each English string _means_, so they don't translate the word.

Quotes from other products were fetched that day from the URLs given. Facts about Elume's own
code cite the file.

## 0. Summary for the writer (10 lines max)

1. Address the reader as **you**. Use short declaratives in the present tense and no contractions ("does not", "is not"), as the shell does today.
2. Spelling is **British** (-ise, -yse, -our, -ll-, -re): labelled, recognised, modelled, cancelled, analysed.
   Protocol and code names keep their own spelling (EIP-7702 "authorization", the `Authorization` header).
3. **No verdict, ever.** The validator rejects safe, secure, trusted, scam, risky, fine, normal, official, audited, recommend, advise, should sign and don't sign.
   State what the request does, what it lets others do, and what is unknown.
4. Fixed terms: approve / approval, unlimited, revoke, spender, simulation, "stays in force", "undetermined" (never "none").
5. Slots: never put "a/an" directly before a slot. The `’s` possessive after a slot is English-only: other locales restructure.
6. Format through Intl. Bare `en` gives US date order ("November 22, 2026") and the Oxford comma, which clash with the British spelling (§5).
7. Card labels: **Content · With · Simulated (Re-run) · Later**. Grade words: **Fact · Simulation · Claim · Inference**. These are concepts, not words (§8).
8. Every other locale is written from §8's meanings, not from these English words.

## 1. Register and form of address

**Decision: "you", plain and neutral.** Use no "we", except where Elume describes its own behaviour ("Elume sends…").
Use no exclamation marks, no emoji and no reassurance.

Observed in the US-English products Elume users also read:

- **MetaMask extension (en strings)**: friendly, contracted:
  - "You're removing someone's permission to spend tokens from your account."
  - "You're giving the spender permission to spend this many tokens from your account."
  - "This site wants permission to spend your tokens."
  - Source: https://raw.githubusercontent.com/MetaMask/metamask-extension/main/app/_locales/en/messages.json
- **MetaMask help (en)**:
  - "tl;dr: MetaMask allows you to manually edit the number of tokens dapps can access."
  - "issuing virtually unlimited approvals is also not problematic in itself"
  - "Both are viable, but option 1 is the safest."
  - Source: https://support.metamask.io/configure/tokens/how-to-customize-token-approvals-with-a-spending-cap/
- **Revoke.cash**: explanatory, neutral:
  - "Token approvals are used to give permission to a smart contract to spend your tokens on your behalf."
    (https://revoke.cash/learn/approvals/what-are-token-approvals)
  - "Permit2 is a smart contract that users need to give an unlimited approval to."
    (https://revoke.cash/learn/approvals/what-is-permit2)
- **Rabby (en strings)**: terse labels: "Approve amount", "Revoke Token Approval", "Simulation Results",
  "Signature may cause asset change", "Risk Level", "Trusted"
  (https://raw.githubusercontent.com/RabbyHub/Rabby/develop/_raw/locales/en/messages.json).
- **Etherscan**: "Etherscan is a Block Explorer and Analytics Platform for Ethereum, a decentralized smart
  contracts platform." (https://etherscan.io/). The token approval checker page (`/tokenapprovalchecker`) returned 403.
- **Coinbase help**: help.coinbase.com returned 403 / a Cloudflare challenge to every fetch, including a real browser.
  A search result shows only its opening line, "When you interact with a dapp, there are two types of permissions you are granting:"
  (https://help.coinbase.com/en-au/wallet/security/dapp-permissions-token-approvals). Its register is otherwise **unverified**.

What Elume takes from them:

- Revoke.cash's neutral explanatory register.
- MetaMask's "permission to spend" framing.

What it does not take:

- Contractions. They are fine in MetaMask's voice, but Elume's shell avoids them. The validator's regexes
  (`src/lib/explain/locales.ts`) also match "don'?t" / "can'?t" forms, so uncontracted text is simpler to check.
- "safest". MetaMask can advise; Elume never does.
- Rabby's "Trusted" and "Risk Level".
- Title Case in labels ("Revoke Token Approval"). Elume uses sentence case: "Revoke the approval".

## 2. How trusted products in this market write

| Product     | Term or pattern                                                                                                                     | Copy?                                                                                      |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| MetaMask    | "Spending cap", "Unlimited", "Remove permission", "Network fee", "Estimated changes", "Signature request", "Secret Recovery Phrase" | Copy the terms; "Estimated changes" shows that simulation output is framed as an estimate  |
| MetaMask    | "Spender", "Interacting with"                                                                                                       | "spender" yes; "Interacting with" is the label MetaMask uses where Elume says "With"       |
| Revoke.cash | "token approvals", "allowances", "on your behalf", "unlimited approval", "expiration time"                                          | Yes; this is the most precise public English on approvals                                  |
| Rabby       | "Approve amount", "Simulation Results", "Signature may cause asset change"                                                          | The terms yes; not "Risk Level" or "Trusted"                                               |
| Etherscan   | "Transaction Hash", "Token Approvals", "Block Explorer"                                                                             | Yes. Readers in every locale see Etherscan in English (no fr/de UI: etherscan.io/de → 404) |
| Coinbase    | unverified (403)                                                                                                                    | —                                                                                          |

**US vs UK.** The products above write American English: MetaMask "Customize", Etherscan "decentralized".
Elume's shell is British. Counted in `src/lib/ui/i18n/`, `src/lib/ui/result/card.ts` and `src/lib/explain/plain*.ts`:
labelled 9×, recognised 6×, unrecognised 1×, recognise 1×, cancelled 2×, modelled 1×, and "Analysed" in `en.ts`.
No -ize form appears except the spec term "authorization".

**Decision: keep British.** It is consistent and already shipped, and crypto readers worldwide read both spellings.
Never mix the two within the shell. Quote third-party names and UI labels as they are spelt ("Customize gas settings").

## 3. Glossary

Every entry is **EN** (this is the source). The last column holds notes for writers of other locales (fr and de details are in `fr.md` and `de.md`).

| Concept                     | Elume term                                                            | Rejected alternatives and why                                           | Notes for other locales                                            |
| --------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| sign (verb)                 | sign                                                                  | "sign off", "authorise" (ambiguous)                                     | Cryptographic signing, not "sign up"                               |
| signature                   | signature                                                             | "sig" (jargon)                                                          |                                                                    |
| signer                      | signer                                                                | "signatory" (legal)                                                     | the account that signs                                             |
| signature request           | signature request                                                     | "prompt", "popup"                                                       | the thing pasted into Elume                                        |
| approve                     | approve (X to move Y)                                                 | "allow" in labels; "authorise" (collides with EIP-7702 "authorization") | Means "grant an allowance", not "agree"                            |
| approval / allowance        | approval (the act), allowance (the standing amount)                   | "permission" only in explanations                                       | Each locale fixes one term                                         |
| spending cap                | cap / limit                                                           | "quota"                                                                 |                                                                    |
| unlimited                   | unlimited ("with no limit" in sentences)                              | "infinite" (false: 2²⁵⁶−1), "max" (that is the button)                  | money-critical                                                     |
| up to / at most             | up to / at most                                                       | "max." in prose                                                         | money-critical                                                     |
| at least                    | at least                                                              | "min."                                                                  | money-critical: a minimum received                                 |
| about (≈)                   | about / ≈                                                             | "roughly", "~"                                                          |                                                                    |
| revoke                      | revoke; revocation                                                    | "cancel" (implies undoing the past signature), "remove" (MetaMask)      |                                                                    |
| spender                     | spender                                                               | "beneficiary", "delegate"                                               | de must avoid "Spender" (= donor)                                  |
| recipient                   | recipient                                                             | "receiver" (Rabby)                                                      |                                                                    |
| sender                      | sender                                                                | "from"                                                                  | the third-person word for a mined tx                               |
| owner                       | owner                                                                 | "holder"                                                                |                                                                    |
| operator                    | operator                                                              | "manager"                                                               | NFT setApprovalForAll operator                                     |
| contract                    | contract; smart contract on first mention                             | "dapp" (the site, not the code)                                         |                                                                    |
| call (noun)                 | call                                                                  | "invocation"                                                            |                                                                    |
| function                    | function                                                              | "method"                                                                |                                                                    |
| call data                   | call data                                                             | "calldata", "input data" (Etherscan's label; may be quoted)             |                                                                    |
| simulate / simulation       | simulate / simulation                                                 | "preview", "dry run"                                                    |                                                                    |
| re-run                      | re-run (of a mined transaction)                                       | "replay"                                                                | Running a mined tx again on its own block's state                  |
| test run                    | test run                                                              | "trial"                                                                 |                                                                    |
| fact                        | Fact (code tag `verified`)                                            | "Verified" as the visible grade word: reviewer                          | Computed or checked by Elume itself                                |
| claim                       | Claim                                                                 | "assertion"                                                             | A third party's statement taken on its word                        |
| inference                   | Inference                                                             | "guess", "assumption"                                                   | Elume's reading by shape or convention; uncertain                  |
| undetermined / inconclusive | undetermined; inconclusive; "not certain" (short)                     | "none", "unknown"                                                       | Never the same as "none"                                           |
| not modelled                | not modelled                                                          | "unsupported"                                                           | British -ll-                                                       |
| verified / checked          | checked (computed here); verified (source code, a hash)               | "audited", "certified", "official" (verdict list)                       |                                                                    |
| "node says"                 | RPC, not proven                                                       | "on-chain data" (implies proof)                                         | A node can be wrong, or lie                                        |
| batch of calls              | batch of calls; "N calls, in this order"                              | "multicall" (a contract name)                                           |                                                                    |
| user operation              | user operation (ERC-4337)                                             | "UserOp"                                                                |                                                                    |
| smart account               | smart account                                                         | "smart wallet"                                                          | MetaMask uses "Smart account"                                      |
| account                     | account                                                               | "wallet" (the app, not the account)                                     |                                                                    |
| address                     | address                                                               |                                                                         |                                                                    |
| delegate / delegation       | delegate / delegation (EIP-7702)                                      | "upgrade" (MetaMask's marketing word)                                   |                                                                    |
| order / fill                | order / filler                                                        | "trade" (validator: an order is not a trade)                            | `locales.ts`: "This is an order, not a trade"                      |
| permit                      | Permit / Permit2 signature                                            |                                                                         | name kept everywhere                                               |
| typed data                  | typed data (EIP-712), "structured message" in plain text              | "JSON"                                                                  |                                                                    |
| message                     | message (personal_sign)                                               |                                                                         |                                                                    |
| raw signature               | raw signature                                                         | "blind signature" (a practice, not a type)                              |                                                                    |
| gas                         | gas                                                                   | "fuel"                                                                  |                                                                    |
| fee                         | network fee                                                           | "gas fee" is acceptable; "commission"                                   | MetaMask "Network fee"                                             |
| gas price                   | gas price                                                             |                                                                         |                                                                    |
| nonce                       | nonce ("a one-time number (nonce)" in plain text)                     |                                                                         | the gloss is in `locales.ts` jargon                                |
| block                       | block                                                                 |                                                                         |                                                                    |
| mined / confirmed           | confirmed; "in block N"                                               | "mined" (proof-of-work word)                                            |                                                                    |
| transaction                 | transaction                                                           | "tx" in prose                                                           |                                                                    |
| transaction hash            | transaction hash                                                      | "TXID", "tx id"                                                         |                                                                    |
| receipt                     | receipt                                                               |                                                                         |                                                                    |
| block explorer              | block explorer                                                        | "scanner"                                                               |                                                                    |
| wallet                      | wallet (the app)                                                      |                                                                         |                                                                    |
| seed / recovery phrase      | recovery phrase; "Secret Recovery Phrase" only for MetaMask's feature | "seed" alone                                                            | Elume never asks for it: say so plainly                            |
| private key                 | private key                                                           |                                                                         |                                                                    |
| network / chain             | chain (in the card), network (for fees)                               |                                                                         |                                                                    |
| native coin                 | the chain's native coin (ETH)                                         | "gas token"                                                             |                                                                    |
| token                       | token                                                                 | "coin" (native only)                                                    |                                                                    |
| NFT / collection            | NFT / collection                                                      |                                                                         |                                                                    |
| swap                        | swap                                                                  | "trade"                                                                 |                                                                    |
| send / transfer             | send (you act), transfer (a movement in a run)                        |                                                                         |                                                                    |
| receive                     | receive                                                               |                                                                         |                                                                    |
| deposit / borrow / stake    | deposit / borrow / stake                                              | "invest", "earn"                                                        |                                                                    |
| sign in                     | sign in (with a wallet; SIWE)                                         | "log in" (2× in en.ts: align), "connect" (a different act)              |                                                                    |
| expires / deadline          | expires / deadline; "never expires"                                   | "valid till"                                                            |                                                                    |
| proxy / implementation      | proxy / implementation                                                |                                                                         |                                                                    |
| verified source code        | verified source code                                                  | "audited code"                                                          |                                                                    |
| descriptor                  | ERC-7730 descriptor                                                   | "clear-signing file" in explanations                                    |                                                                    |
| token list                  | token list                                                            |                                                                         |                                                                    |
| points                      | points                                                                | "credits", "tokens" (collides with ERC-20)                              | billing units; not rewards or a score                              |
| plan                        | plan                                                                  | "tier", "membership"                                                    | a subscription                                                     |
| point pack                  | point pack; "top up"                                                  | "bundle"                                                                |                                                                    |
| AI explanation              | AI explanation / plain-language explanation                           | "AI analysis", "AI verdict"                                             |                                                                    |
| In plain words              | In plain words                                                        | "TL;DR", "Summary"                                                      | the AI sentence heading                                            |
| Original (English)          | Original (English)                                                    |                                                                         | Marks text not yet in the page's language; never an end state      |
| Simple / Pro view           | Simple / Pro                                                          | "Basic / Advanced"                                                      | A view toggle, **not** a paid tier                                 |
| Safe                        | Safe (the multisig wallet)                                            |                                                                         | A name: never translate it; the validator excepts it (`SAFE_NAME`) |

## 4. Grammar notes for templates with inserted values

**Articles before slots.** "a/an" depends on the slot's first _sound_:

- "an ERC-20" (ee-), "an NFT" (en-), "a USDT approval" (you-), "a 0x… address" (zero-ex), "a 1inch order" (one-).
- Never write `a {x}` or `an {x}`. Put a fixed noun first: "the token {symbol}", "the address {addr}", "your {symbol}".

**Possessive after a slot.** `` `${who.short}’s ${slot}` `` and `['Your account currently runs', '’s code (an EIP-7702 delegation)']`
in `src/lib/ui/result/card.ts` are fine in English. No other locale can reuse that split, though: French needs "le code de X",
German needs "den Code von X … aus", and Japanese and Korean put X first with a particle. Prefer whole-sentence functions,
even in English, for anything new.

**Agreement with the slot.** In the third person (observer), "its USDT" refers to "the sender" (`plain-gold.ts`: "The sender approves Permit2 to move its USDT").
Keep "its". It avoids guessing a gender, and other locales need their own solution (de "seine" is masculine).

**Plural.** Use `count(n, { one, other })` from `src/lib/ui/i18n/format.ts`, never `n === 1`. The ternary is correct for English,
but it is copied into other locales, where it is false: fr treats 0 and 1.5 as singular, and ru and pl have four forms.
`en.ts` still has `n === 1 ? '1 point' : …` in several places. 0 is plural in English: "0 points". "1.5 points".

**Lists.** Bare `en` resolves to en-US: `Intl.ListFormat('en')` gives "USDT, USDC, and DAI" (with the Oxford comma), while en-GB gives
"USDT, USDC and DAI". The comment in `format.ts` says "a, b and c", which does not match bare `en`. Pick one (§5).

**Tense and mood.**

- Use the present for what the request does: "You approve…", "this transaction fails".
- Use "would" only for a hypothetical new transaction: "A new transaction with this call would fail…".
- Never use "will" about the future chain.

**Hedges.** Grade words carry the uncertainty, so do not add "may", "might" or "possibly" on top of an Inference. And never drop the hedge from an Inference.

## 5. Typography and formatting

- **Quotes**: “ ” and ’, as the shell already writes. Straight quotes only inside code.
- **Separators**: middle dot " · " between short items; colon before an explanation.
- **Ellipsis**: in addresses "0x8c79…b9A9", U+2026, no spaces.
- **Numbers**: Intl `en` gives "1,234.5". The shell hard-codes `toLocaleString('en-US')` for block numbers (`en.ts`), which gives the same output.
- **Token amounts**: "1,000.5 USDT", with a space before the symbol (U+00A0 recommended). "500 USDC", "0.067 ETH". Write currency as "$1,234.50" or "US$" only if needed.
- **Percent**: no space, "12.5%".
- **Dates and times**: `localTime` (`src/lib/format/time.ts`) prints "Nov 22, 2026, 21:05 UTC" for `en`: US day order, 24-hour clock.
  `dateFor('en')` prints "November 22, 2026". The gold explanations (`src/lib/explain/plain-gold.ts`) write "until 1 December".
  - **Decision**: write day–month in prose, to match the British spelling ("1 December", "22 November 2026").
  - **Engineering**: either set the English Intl tag to `en-GB` (which gives "22 November 2026", "22 Nov 2026, 21:05", and "a, b and c") or accept US order consistently. Do not mix the two.
  - Always show the zone ("UTC").
- **Capitalisation**: sentence case for titles, labels and buttons ("What you are signing", "Copy link"). Proper names keep theirs ("Permit2", "Uniswap", "Safe").
- **Line breaking**: English labels are the shortest of all locales. Do not design layouts around them. The card label column is `auto` (`Overview.svelte`), so other locales' labels will be longer (de and fr ≈ 9–12 characters, §5 of those guides).
- **Verbatim quotes**: the revert reason goes inside “ ”, as written by the contract, with no `sic`, no translation and no case change.

## 6. Sensitivities

- **Words that look neutral but the validator treats as verdicts**: _fine, ok, normal, routine, acceptable, reasonable, official, well-known, genuine, legit,
  unusual, suspicious, worry, reassure, peace of mind, at risk, lose, loss_, and "cannot be stolen". See the English verdict regexes in
  `src/lib/explain/locales.ts`. They are all reassurance or alarm in disguise.
- **"Safe"** is both a verdict word and a wallet's name. Write the name with a capital S and an article where possible ("the Safe", "Safe’s implementation").
- **Gambling and earnings**: no "earn", "win", "bet", "jackpot", "gas war". "Stake" is a protocol action only.
- **Drama**: "drain" is on the verdict list. Write what is allowed: "may take up to 500 USDC from you".
- **The tagline**: "Explain what you sign. Show what it does." The two imperatives are addressed to Elume itself, as a principle,
  _not_ to the reader. Translators must not render them as orders to the user. Several languages use infinitives here (fr, de).
- **"Later"** looks like a "remind me later" button. **"With"** looks like a dangling preposition. **"Claim"** looks like an airdrop button or an insurance claim. See §8.
- **Naming**: write "Ethereum", "the chain", "mainnet". Never "the ETH network". Do not write about nations or politics in examples.

## 7. Regulatory wording risks and how to say "this is not a verdict" naturally

**Never use about a request, address, contract or token:**

- safe / unsafe / safest; secure / insecure; trusted / trustworthy; guaranteed; risk-free / low-risk / high-risk
- legit / scam / fraud / malicious / dangerous; audited / official
- recommend / advise / we suggest; you should (not) sign; go ahead; proceed
- financial advice, and also "Not financial advice" / "NFA". That disclaimer signals the text is close to advice. Elume simply gives none.

**Why.** Under MiCA, "providing advice on crypto-assets" means "offering, giving or agreeing to give personalised
recommendations to a client … in respect of one or more transactions relating to crypto-assets" (EN text, Art. 3,
https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32023R1114). "Sign this" or "don't sign this", about one transaction,
is that shape. Outside the EU, US regulators also treat "safe/guaranteed" claims as misleading. This is a reading, not legal advice: unverified with counsel.

Elume markets no crypto-asset. Do not add the MiCA Art. 7(1)(e) statement or any broker risk boilerplate.

**"Not a verdict", natural English (already in the shell):**

- "It never says whether to sign." (landing meta description, `en.ts`)
- "This is a classification, not a safety check." (`src/lib/explain/locales.ts`)
- "A result under those conditions, not a promise." (basis meaning of Simulated, `en.ts`)
- "That is not a finding that everything is known: read the scope." (`en.ts`)
- "AI-written; it can be wrong. The card is what Elume checked."
- Additional natural forms: "Elume doesn't tell you whether to sign. That decision is yours." Use the contracted form only in marketing copy, if at all.

## 8. The 12 sample strings

What each string **means**. Writers of other locales translate the meaning in the right-hand column, not the English word.

| #   | English                                                                                     | Meaning (write this)                                                                                               | Confidence | Ambiguity for translators                                                                             |
| --- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------- | ----------------------------------------------------------------------------------------------------- |
| 1   | Explain what you sign. Show what it does. (h1: Understand what you sign.)                   | Elume's principle: it explains the request you are about to sign and shows its effect.                             | high       | Not a command to the user; fr and de use infinitives. "it" = the signed request                       |
| 2   | Content (long: What you are signing)                                                        | The row naming the action and asset the signature commits to                                                       | high       | Not "media content" or "contents of a page"                                                           |
| 3   | With                                                                                        | The row naming the other party: spender, recipient, operator, delegate or site                                     | medium     | Not a preposition. MetaMask's label here is "Interacting with". It is never the signer                |
| 4   | Simulated (mined tx: Re-run)                                                                | The row with what a simulation on current chain state shows. For a mined tx, what re-executing it showed           | high       | Not "fake". "Re-run" is a label, not a button ("run again")                                           |
| 5   | Later                                                                                       | The row with what stays possible after signing (an allowance in force, a delegation that keeps running)            | medium     | Not "postpone" or "remind me later". Not "the future" in general                                      |
| 6   | Fact                                                                                        | Grade: computed or checked here, from the request or from checked data                                             | high       | The code tag is `verified`; the brief calls it "Fact". Confirm which word ships                       |
| 7   | Simulation                                                                                  | Grade: observed by running the request on a stated block's state                                                   | high       | Distinct from row 4's label even when the word is the same                                            |
| 8   | Claim                                                                                       | Grade: a third party's own statement, taken on its word (a token's symbol(), a registry, a source channel)         | medium     | Not an airdrop "claim", an insurance claim, or a legal right                                          |
| 9   | Inference                                                                                   | Grade: Elume's reading by shape or convention; uncertain by nature                                                 | medium     | Not a "conclusion" (too certain), not a "guess" (too weak)                                            |
| 10  | unlimited                                                                                   | The allowance has no cap (max uint), in force until revoked                                                        | high       | Not "infinite" or "no expiry": expiry is a separate fact                                              |
| 11  | You approve Permit2 to move your USDT with no limit; it stays in force until you revoke it. | You grant the contract named in the slot a standing permission over this token, with no cap, until you revoke it   | high       | "approve" = grant an allowance. "move" = transfer from your account. "it" = the approval, not Permit2 |
| 12  | Simulated on the current chain state, this transaction fails: {reason}.                     | A simulation of this transaction on today's chain state ends in failure; the contract's own reason follows, quoted | high       | {reason} stays verbatim in its original language. "current" = the state read, not the future          |

With real slot values:

- #11 with an address: "You approve 0x8c79…b9A9 to move your USDT with no limit; it stays in force until you revoke it."
  No article is needed, because a bare address works like a name. The third person (`plain-gold.ts`): "The sender approves Permit2 to move its USDT with no limit, until the sender revokes it."
- #11 capped: "You approve Permit2 to move up to 1,000.5 of your USDT; …". "up to" is money-critical.
- #12: "Simulated on the current chain state, this transaction fails: “Min return not reached”."
  Add the curly quotes. If the template does not, the reason looks like Elume's own words.

## 9. Open questions for the native reviewer

1. British spelling with US date order: switch the Intl tag to `en-GB`, or keep `en` and write US order everywhere?
2. Oxford comma: `en` adds it, `en-GB` and the `format.ts` comment do not. Which one?
3. "Fact" or "Verified" as the visible grade word? The code tag is `verified` (`en.ts` basis tags).
4. "With": is "Interacting with" (MetaMask) clearer for first-time readers, at the cost of width?
5. "Later": would "Afterwards" or "Stays possible" be less likely to be read as a postpone button, by English readers and by translators?
6. "Sign in" / "sign-in" (about 20×) vs "login" (2×) in `src/lib/ui/i18n/`: align on "sign in".
7. Are contractions ever acceptable (marketing pages only)?
8. Should the AI disclosure say "AI-written; it can be wrong." or "Written by AI; it can be wrong."?
