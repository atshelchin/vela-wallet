# Process: how the text gets written, and how it is proven

## 1. Write from meaning, not from the English sentence

Translating `en.ts` line by line produces the "translated" feel the owner wants to avoid: English
clause order, English emphasis, and English hedges ("by itself", "on its word") carried over
literally. Instead, each message is authored per locale from a **context packet**:

| Field                            | Source                                                                                       | Example (`BatchNotAtomic`)                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| id + typed slots                 | `MSG_TABLE`, `brief-table.ts` (slot roles: `Party.Spender`, `Amount.Permitted`…)             | `n: Count`                                                                                                       |
| Semantics, in a fixed vocabulary | new: one line per id, written once in English _as a specification_, not as copy              | "the wallet is allowed to submit the calls separately; if a later call fails, earlier ones may already be final" |
| Money-critical flags             | new: per id, the claims a reader could act on                                                | `may-partially-execute = true`                                                                                   |
| When it appears                  | case ids from the corpora (`gate.spec.ts` replay sets, the 22 snapshots)                     | `safe-multisend`, `eip7702-batch-approve-2025`                                                                   |
| Where it appears + width budget  | component + budget (§6)                                                                      | step row, Pro view, 2 lines at 360 px                                                                            |
| Screenshot                       | rendered en and zh-CN page with the string highlighted                                       |                                                                                                                  |
| Reference renderings             | en **and** zh-CN, as two references, so the writer sees what is meaning and what is phrasing |                                                                                                                  |
| Glossary terms it must use       | `locales/<tag>.md` §3                                                                        | "batch of calls" term, "wallet" term                                                                             |

The writer (human or model) writes the locale's sentence from the semantics, using the glossary,
and then reads the two references only to check that nothing is missing.

**Who writes the first draft.** A strong model can write from the packet (see `ai-sentence.md` §4
for per-language strength), with the locale's style guide as its system prompt. Drafting is cheap.
The proof is everything below.

## 2. Second, independent native-register review

- A _different_ model family from the writer's (the same principle as the AI sentence: writer
  DeepSeek, checker Claude Haiku, `src/lib/server/ai/provider.ts:166-168`) reviews each string
  against the style guide. It flags register drift, calques, a wrong term and unnatural word order,
  and proposes a rewrite. The reviewer sees the packet, not the writer's reasoning.
- Disagreements go into a queue for the human reviewer (§8). They are never auto-resolved by a
  third model voting.

## 3. Meaning check for money-critical terms (automated, fail closed)

The worst failure is not awkwardness but a false statement: "approve" read as "confirm", "unlimited"
as "unlimited time", "revoke" as "cancel the transaction", "at least" as "at most", "spender" as
"sender" (MetaMask's own ru files do this, `locales/ru.md` §2), a wrong plural that changes a count.

1. **Typed semantics per id.** Each money-critical id carries machine-checkable claims: `action ∈
{approve, revoke, send, receive, swap, sign, delegate, order}`, `amount.qualifier ∈ {exact,
at_least, at_most, about, unlimited, raw}`, `party.role ∈ {spender, recipient, sender, operator,
delegate}`, `possible_after ∈ {none, until_revoked, until_expiry, once}`, `outcome ∈ {succeeds,
fails, undetermined}`, `perspective ∈ {signer, observer}`.
2. **Read-back.** An independent model, given only the localised sentence (filled with real slot
   values from three corpora cases) and the empty form, fills the form. Any mismatch with the typed
   claims fails the string. This is a back-translation into _structure_, not into English, so it
   tests what a reader would understand.
3. **Forbidden-confusion lists per locale**, applied mechanically to every string and every AI
   sentence:

| Locale   | Forbidden confusions (examples)                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ja       | 無期限 for unlimited (it means "no time limit": use 無制限); 以下 vs 未満 (≤ vs <) checked against the qualifier                     |
| ko       | 무기한 for unlimited (use 무제한)                                                                                                    |
| ru       | «Вывод» as the inference grade (it means _withdrawal_); «отправитель» for spender                                                    |
| tr       | «onaylamak» for approve where it also means "confirm the transaction" (`locales/tr.md`: use "harcama izni")                          |
| vi       | phê duyệt / chấp thuận for approve (they also mean confirming the transaction): use cấp quyền; đặt cược for stake (it means betting) |
| id       | mempertaruhkan for stake (betting); jaminan for collateral (also means "guarantee")                                                  |
| de       | "Spender" (it means _donor_); "sicher" (it means both "safe" and "sure": never in a statement about the request)                     |
| es-MX    | "canjear" for swap (in Mexico it means redeeming points)                                                                             |
| pt-BR    | "assinatura" for the paid plan (it also means "signature"): use "plano"                                                              |
| it       | "portafoglio" (it also means investment portfolio): use "wallet"; "Fatto" as a grade word (it also means "Done")                     |
| fr       | "sûr", "sécurisé" in statements                                                                                                      |
| zh-TW/HK | 北京时间 / 北京時間; Simplified characters; mainland-only words (信息, 默认, 软件, 视频) where the local word differs                |

4. **Verdict lexicons per locale** (from each `locales/<tag>.md` §7) are added to `ALL_VERDICTS`
   (`src/lib/explain/locales.ts:487`). These patterns apply to every statement whatever its
   locale, as they already do for en and zh, and they also apply to the shell's own strings in a
   test (not only to AI output).

## 4. In-context review on rendered pages

Strings are reviewed where they appear, not in a spreadsheet. A fixed set of **ten pages per
locale**:

1. landing
2. `/cases` gallery
3. case `approve-permit2` (Simple)
4. case `permit2-signature`
5. case `okx-swap-fails`
6. case `safe-revoke`
7. case `eip7702-batch-approve-2025` (longest; Pro)
8. a mined transaction (`mined/okx-before`)
9. `/privacy`
10. `/account` with the points and sign-in states, plus one error view

Render each at 360 px, 768 px and 1280 px, in light and dark mode. Screenshots are produced by the
existing Playwright setup (`playwright.config.ts`) in a CI job, never by a dev server on a
reviewer's machine.

Checks on those renders:

- **Truncation and overflow**: existing reading-budget and overflow tests
  (`src/routes/inspect/budget.e2e.ts`, `routes/cases/*.e2e.ts`) are parameterised over all 15
  locales; today they branch on en/zh.
- **Line breaking**:
  - de/ru/tr/fi-style long words: `hyphens: auto` with the right `lang`, `overflow-wrap: anywhere`
    only as a last resort.
  - zh/ja: browser line breaking with `line-break: strict` (kinsoku). Never `word-break: keep-all`
    in prose. Keep the card's existing `keep-all` units (`Overview.svelte:886`) for amounts.
  - ko: `word-break: keep-all` on prose, so words do not split mid-syllable-block.
  - Numbers, symbols and units joined with U+00A0. No line break between "128,81" and "USDT", or
    between "至少" and its amount.
- **Glyph variants**: the same code point drawn with the wrong regional glyph (see §5).
- **Mixed-script lines**: a Latin token inside CJK or Cyrillic text keeps its spacing rule (no space
  in ja, a space in zh-CN, no space before a ko particle).

## 5. Fonts and `lang` per script variant

`src/app.css:55-57` today ends with `'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei'`. A
Japanese or Traditional Chinese page on Windows falls back to YaHei and draws mainland glyph shapes
for shared code points (e.g. 直, 角, 骨, 次, 写, 浅). Fix:

```css
:root {
	--font-cjk: 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC';
}
:lang(zh-TW) {
	--font-cjk: 'PingFang TC', 'Microsoft JhengHei', 'Noto Sans TC';
}
:lang(zh-HK) {
	--font-cjk: 'PingFang HK', 'Microsoft JhengHei', 'Noto Sans HK', 'PingFang TC';
}
:lang(ja) {
	--font-cjk:
		'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Yu Gothic UI', 'Yu Gothic', 'Meiryo',
		'Noto Sans JP';
}
:lang(ko) {
	--font-cjk: 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR';
}
--font-sans:
	ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial,
	var(--font-cjk), 'Noto Sans', sans-serif;
```

- `<html lang>` must be the full regional tag: `zh-CN`, `zh-TW`, `zh-HK`, `ja`, `ko`, and so on.
  `app.html:51` writes `zh-CN` for "zh" only. Mixed-language islands (marked English quotes, the
  language menu's options) keep their own `lang`, as `SiteHeader.svelte:50` already does.
- **vi**: check stacked diacritics (ặ, ề, ữ) in the chosen fonts at small sizes; mono addresses are
  unaffected.
- **tr**: `text-transform: uppercase` anywhere on a Turkish page needs `lang="tr"` on the element
  (İ/ı), and never applies to slot values.
- No web fonts are needed (the system stacks cover all 15 scripts). If the owner adds a brand web
  font, it must not cover CJK (a wrong-region CJK web font is worse than the system one).

## 6. Text expansion budgets

Rough expansion over English for UI strings (industry rules of thumb, to be measured on Elume's own
strings once drafted):

- de: +30–35%
- ru, tr, vi, id: +20–35%
- fr, es, pt, it: +15–30%
- ja, zh, ko: fewer characters, but each glyph is about 1.7–2× as wide; net width about 0.7–1.0×
  English

Per-component budgets, enforced by Playwright measuring rendered width per locale (the current
budget tests extended):

| Component                                                        | Budget                                                       | Riskiest locales                                                                                                           |
| ---------------------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Card row labels (Content / With / Simulated / Later)             | one line in the label column at 360 px (≈ 10–12 Latin chars) | de (a Re-run label like "Erneut ausgeführt" will not fit: needs a shorter word), ru, tr                                    |
| Grade chips (Fact / Simulation / Claim / Inference)              | ≤ 12 Latin chars or 4 CJK                                    | ru «Предположение» (13 letters): measure. Allow the chip to wrap rather than shorten it into a word that drifts in meaning |
| Card titles per BriefId (`card.ts` title table)                  | one line at 360 px                                           | de, ru                                                                                                                     |
| Header nav + language menu                                       | one line at 768 px                                           | de, ru, vi                                                                                                                 |
| AI sentence                                                      | words / characters per §ai-sentence                          | all                                                                                                                        |
| Buttons ("Explain in plain language", "Explain again · 1 point") | one line at 360 px                                           | de, fr, ru                                                                                                                 |

**Pseudo-localisation** (`en-XA`): every shell string becomes "⟦Ŵĥàţ ýöû àŕé šîĝñîñĝ ·····⟧",
accented plus about 40% longer, bracketed. The rendered ten pages then show two things:

1. any text **without** brackets: a hard-coded string (the inline words listed in `inventory.md` §2
   row 19 will show up);
2. any clipped bracket: an overflow.

A second pseudo-locale, `ja-XA` (full-width forms plus CJK punctuation), tests CJK line breaking and
the spacing pass.

## 7. Automated gates (per locale, all fail closed)

1. **Exhaustiveness**: every table typed `Record<LocaleCode, …>` (`satisfies`), so a missing locale
   or key is a type error. This replaces the 33 `'en' | 'zh'` shapes (`inventory.md` §3).
2. **Slot parity**: every template of every locale uses exactly its id's slots (extend `msg.spec.ts`
   to brief and titles once they have ids).
3. **Plural coverage**: every count selector covers the locale's CLDR categories (`grammar.md` R1).
4. **Citation lint**: no suffix or particle attached to a slot (`grammar.md` R2).
5. **No foreign-script prose / no English prose**: generalise `gate.spec.ts`.
   - Non-Latin locales (zh-*, ja, ko, ru): a run of N Latin-letter words outside quotes and
     identifiers.
   - Latin-script locales (vi, id, tr, es, pt, fr, de, it): a language-ID check per row. Use a
     stop-word ratio for English (the, and, of, is, to, which, that) above a threshold, outside
     quotes, identifiers and glossary terms marked EN.
   - zh-TW and zh-HK: **no Simplified-only characters** (a list of characters whose Traditional
     form differs, checked against OpenCC's mapping), and **no zh-CN-only words** (from
     `locales/zh-TW.md` §3 / `zh-HK.md` §3).
6. **Typography**: per-locale quote marks; fr U+202F/U+00A0 before `; : ! ?` and inside « »; no
   ASCII `"` inside CJK prose; NBSP between number and unit.
7. **Verdict and forbidden-term lists** (§3.3–3.4) over every shell string and every recorded AI
   explanation.
8. **Glossary conformance**: for each concept, the locale's chosen term appears and the rejected
   alternatives never do. This generalises `src/lib/ui/i18n/terms.spec.ts`, which is zh-only today.
   Its rule "never 「」" must become zh-CN-only.
9. **Formatting snapshots**: number, date, time, percent, list and plural outputs per locale pinned
   in a test. ICU differences across browsers (ko "PM" vs "오후") show up as test failures, not as
   surprises in production.
10. **Recorded cases**: all 22 snapshots render in every locale with zero English-prose rows in the
    card and Simple view. For the Pro view the counts are pinned until stage 2.

## 8. The honest limit: what an AI-run process can and cannot prove

**AI plus code can support these claims:**

- every key exists and every slot is used (mechanical);
- plural, case and particle constructions are grammatical for every slot value in the corpora
  (mechanical plus model read-back);
- money-critical meaning matches the typed semantics (read-back into structure; §3);
- no verdict words, no forbidden confusions, the glossary is followed (lexical lists);
- typography and formatting are per locale (mechanical);
- the text fits (Playwright);
- each guide's terms match what named products in the market write (quoted evidence in
  `locales/*.md`). This is evidence, not proof of current usage.

**Only a native human reader can establish these:**

- that a page has **no translated feel**: rhythm, emphasis, calques, the "too correct" register;
- whether a tone reads as **cold, condescending or salesy** to that market;
- **connotations and offence** that are not lexical (an example, a metaphor, an image, a colour
  meaning; e.g. red means "price up" in ko, `locales/ko.md` §6);
- whether a market's term choice is **current** (crypto vocabulary moves within a year);
- **legal or regulatory reading** of marketing lines (a lawyer, not a linguist; `locales/*.md` §7
  only identifies the risk).

**Models are least reliable** where training text is thinnest or most mixed: zh-HK (written
Standard Chinese with HK vocabulary, easily mixed with Taiwan or mainland usage), vi (diacritics,
pronoun register), tr (suffix harmony on loanwords), id (Anda/kamu register mixing). These four
need the human check most.

## 9. The cheapest effective human check

**Per locale: one paid 90-minute session with a native reader who uses a crypto wallet in that
language** (not only a translator: someone whose wallet and exchange are set to that language).
Two people for zh-TW and zh-HK, never the same person for both, and never a mainland reviewer for
either.

Material, prepared by the pipeline:

1. **The 150 highest-traffic strings**:
   - the card's row labels and grade words;
   - the 40 most frequent Simple-mode sentences in the corpora, with real values;
   - the AI gold examples;
   - the landing page, sign-in, points and plan;
   - the top 10 errors;
   - the verdict disclaimer ("AI-written; it can be wrong…", "never says whether to sign").
2. **The ten rendered pages** of §4 at phone width.
3. **A two-minute retelling task**: the reader looks at the `approve-permit2` and `okx-swap-fails`
   cards for 20 seconds each and says, in their language, what signing would do. The answer is
   scored against the typed semantics. This tests understanding, not wording.

Rubric (each string or page element scored 0 / 1 / 2):

| Dimension             | 0                             | 1                                       | 2                                  |
| --------------------- | ----------------------------- | --------------------------------------- | ---------------------------------- |
| Meaning               | says something different      | ambiguous                               | exactly what Elume means           |
| Natural               | "I would never write this"    | understandable but foreign              | "a local product would write this" |
| Term                  | wrong or rejected term        | acceptable but not what the market says | the market's term                  |
| Register              | wrong form of address or tone | inconsistent                            | consistent with the guide          |
| Offence / connotation | any flag (free text)          | —                                       | none                               |

Plus one overall question: "Where on these pages did you feel it was translated?" (free text, with
screenshots marked).

**Pass bar**: no 0 on Meaning or Offence anywhere; ≥ 90% of items at 2 on Natural; every 0 or 1
fixed and re-checked by the same reviewer asynchronously (about 20 minutes).

**Cost**: freelance native reviewers with crypto familiarity range widely by market. Plan on the
order of a few hundred USD per locale per round (90 minutes plus the re-check). For 14 locales,
about one to a few thousand USD per full round. This is unverified market pricing; obtain quotes.
A round is needed at first release and again for each large batch of new message ids (stage 2).

**What to ship before the human check passes:**

- The locale is reachable only with `?lang=<tag>`, is not in the language menu, is not offered by
  `navigator.languages` negotiation, and is `noindex`.
- The AI sentence for that locale stays off (`EXPLAIN_LOCALES` entry absent).
- Internal testers and the reviewers use these links.
- A locale enters the menu, negotiation and the AI list only after its session passes.

This keeps the "no translated feel" promise true for every visitor who did not explicitly ask for
an unreviewed language.
