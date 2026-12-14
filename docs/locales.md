# Writing a locale

This guide is for whoever writes Elume in a new language, a person or an agent. It covers the
files you create, how to check them, the template syntax, and the rules every sentence follows.

Elume explains a signature request or a transaction as evidence-graded statements. It never says
whether something is safe, and it never words "not determined" as "none". Your text must keep
both promises in your language.

## 1. What already exists

Every planned locale already has a row in `src/lib/locale/registry.ts`. The row holds its code,
its URL prefix, its menu name, its `Intl` tag, its quotation marks, its colon, how it spaces CJK
and Latin text, its punctuation spacing and its line breaking. Number, date, list and plural
formatting needs nothing from you: it comes from that row and `Intl`.

Every locale also has a rules file, `src/lib/locale/rules/<code>.ts`. It holds the patterns the
lint enforces for your language and your list of verdict words. Fill in the verdict list (§6).

## 2. The files you create

Your strings are stored under the row's `key`. It is the same as the code, except Simplified
Chinese, whose key is `zh`. Each file below is yours alone. No other locale's writer edits it, so
several locales can be written at the same time without touching the same file.

Start each file from the English one for its keys and structure, then write every string from what
it means, in your language: do not translate the English sentence (`docs/locales/process.md` §1).
Your locale's style guide, `docs/locales/style/<code>.md`, has the register, the glossary and the
words to avoid; `docs/locales/grammar.md` has what the templates must cope with in each language.
Keep the export names, swapping only the locale part:
`EN_BASIS` becomes `ZH_TW_BASIS`, `simpleEn` becomes `simpleZhTw`, `en` becomes `zhTw` (or
`ZH_TW`: the gate accepts either form). With
`<k>` standing for your key:

**The core's messages** (templates: §4)

- `src/lib/ui/msg/<k>.ts`: your barrel (spreads the area files, `satisfies Templates`), plus the
  request and batch ids
- `src/lib/ui/msg/cat/basis.<k>.ts`, `contracts.<k>.ts`, `fields.<k>.ts`, `report.<k>.ts`,
  `rows.<k>.ts`, `signature.<k>.ts`, `simulation.<k>.ts`, `titles.<k>.ts`
- `src/lib/ui/msg/words.<k>.ts`: the core's closed word sets, quote attributions, clause
  separators and ordinals. Give a word its forms and gender if your templates ask for them (§4.3).

**Simple mode and the card** (templates)

- `src/lib/brief/words.<k>.ts`: every sentence, caption and condition of Simple mode
- `src/lib/ui/result/answered.<k>.ts`, `card.<k>.ts`, `details.<k>.ts`, `headlines.<k>.ts`,
  `inferred.<k>.ts`, `mined-card.<k>.ts`, `mined.<k>.ts`, `party-words.<k>.ts`, `values.<k>.ts`,
  `words.<k>.ts`
- `src/lib/format/words.<k>.ts`: amount qualifiers ("about", "at least") and long integers
- `src/lib/identity/name.<k>.ts`: chain names, and how a listed protocol's name reads

**Tables keyed by the core's English text** (each key is a core title; you translate the value)

- `src/lib/brief/titles/<k>.ts`: the core's titles and labels (a large table may import a
  `labels.<k>.ts` of its own)
- `src/lib/brief/titles/observer.<k>.ts`: titles said of a transaction already sent, only where
  the title addresses the signer
- `src/lib/brief/plain/<k>.ts`: what each finding means, in plain words

**The interface** (plain text: §5)

- `src/lib/ui/i18n/<k>.ts`: chrome, pages, the account, docs, errors (`satisfies Messages`)
- `src/lib/ui/i18n/simple/<k>.ts`, `showcase/<k>.ts` (including the 22 case texts),
  `glossary/<k>.ts`
- `src/lib/ui/i18n/steps.<k>.ts`: the core's progress lines
- `src/lib/ui/i18n/hosts.<k>.ts`: the privacy page's host list, by entry id (the English is
  `src/lib/hosts.ts`)
- `src/lib/signthis/i18n/<k>.ts`: the SignThis request panel on /inspect (plain text, wired in
  `src/lib/signthis/i18n/index.ts`)

**Not in this list:** the AI explanation, which has its own locale table in
`src/lib/explain/locales.ts` and its own tests. The interface offers the explanation only in
locales that table has.

## 3. Wiring, then the checks

Write the files while your row's status is `planned`. Nothing is served yet, and the gates check
only served locales.

When the files are ready, set the row's status to `preview`, which serves the locale only when
its URL is asked for. Your key then joins `LangKey`, and the type checker lists every table that
lacks it. Add one line per table, `<k>: X_<K>`, to each aggregator. It is the only change outside
your own files: `ui/msg/render.ts`, `ui/msg/words.ts`, `ui/i18n/locales.ts`,
`ui/i18n/{simple,showcase,glossary}/index.ts`, `ui/i18n/steps.ts`, `ui/i18n/hosts.ts`,
`brief/templates.ts`, `brief/index.ts`, `brief/titles/index.ts`, `brief/plain/index.ts`,
`format/words.ts`, `identity/name.ts` and the `ui/result/*.ts` tables. Do this once all your
files are written, as one change.

Then run:

```sh
npx svelte-check                  # every table without your key, every wrong shape
npx vitest --run src/lib/locale   # the gates (below) and the template tests
npx vitest --run                  # everything, in the background: it takes minutes
```

The gates (`src/lib/locale/gates.spec.ts`) fail on:

- a table with an English file but no file of yours, or a file of yours with no English one;
- a missing or extra key, or a value of another kind than English's;
- a template naming other slots than English's. The core's messages are checked against the
  core's own slot list. A few brief entries may use any of the values their code passes; the
  gate lists them (`PASSED`).
- a core message id or core word you lack;
- any lint problem (§4.5);
- a verdict word from your rules file in any of your strings.

The pseudo-locale (`src/lib/locale/pseudo.spec.ts`) checks the code around your strings. It
renders every case's card, brief and rows with accented, bracketed English in place of the
Chinese tables, and fails on any plain English or Chinese left on the page. Such text is written
in code rather than in a table, which is a gap for every locale. Report it; don't work around it.

Set the status to `live` only after a native speaker's review.

## 4. The template syntax

Templates are plain strings. Code chooses which template, and which values go in it. The
template chooses the words.

### 4.1 Slots

| Syntax    | Meaning                                                                                                                                                                          |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{x}`     | The value of slot `x`, inserted as it is: an address, a symbol, a name, an amount, a number, a third party's words. A value is never changed.                                    |
| `{x^}`    | The slot's first letter capitalised, your language's way, where a sentence starts with it. Only your own words change (a nested sentence, a word); a cited value stays as it is. |
| `{{` `}}` | Literal braces (outside a selector).                                                                                                                                             |

A third party's words (a revert reason, a descriptor's label) arrive as a quote. The renderer
puts them in your quotation marks, so don't add marks of your own.

### 4.2 Selectors

`{x|key:…|key:…|other:…}` picks one case by the value of `x`. Each case is a template itself, so
it can hold slots and further selectors.

| Selecting on    | Keys                                                                                               | Example     |
| --------------- | -------------------------------------------------------------------------------------------------- | ----------- |
| a number        | its CLDR plural category (`zero one two few many other`); an exact value `=0`, `=1` is tried first | `{n         | one:{n} вызов        | few:{n} вызова                   | many:{n} вызовов | other:{n} вызова}` |
| the perspective | `signer` (the one about to sign), `observer` (a reader of a sent transaction)                      | `{@who      | signer:Вы разрешаете | observer:Отправитель разрешает}` |
| a flag          | `true`, `false`                                                                                    | `{unlimited | true:sans limite     | false:jusqu’à {amount}}`         |
| a value         | its name, as the English template lists them                                                       | `{whose     | safe:…               | you:…                            | other:…}`        |
| a word          | its gender, from your word table                                                                   | `{what      | m:этот {what}        | f:эта {what}                     | n:это {what}}`   |

A brief's party slot (`whom`, `to`, `owner`, `whose`, `from`, `by`…) can also be selected on by its kind:
`address` (a bare short address), `account` (an account named with its own head noun, "the Safe 0x…"), `you`,
`phrase` (words that name no one, "an address the request does not name") or `name` (a protocol's, an ENS
name): `{whom|address:o endereço {whom}|other:{whom}}`. A nested core message can be selected on by its id
(`{until|TimeNeverLargest:…|other:until {until}}`), and one of the core's closed words by its id
(`{status|StatusSucceeded:…|StatusFailed:…}`): a status, an outcome or a role can be worded per kind instead of
cited as a bare word. The mined card's status is selected the same way (`{status|Succeeded:…|NotRead:…}`):
code never changes a label's case, so a locale writes its own mid-sentence form or cites the label.

More keyed values in the brief (s5): an allowance line (`allow.*`) gets, beside `{asset}` (which already
carries its owner: "your USDT", "i tuoi USDT"), the symbol alone `{sym}` and whose it is `{whose|yours:…|owned:…|other:…}`
(`owned`: `{owner}` names the account), so a locale can put its own words between them ("tous vos {sym}", "tutti i
token {sym} {owner…}"); a control change's `{slot}` word is keyed by the core's slot or event id (`Owners`,
`SafeImplementation`, …; `Any`), for its gender and number (`{slot|Owners:ai proprietari|other:…}`); a condition's
`{kind}` is keyed by the account kind (`{kind|Safe:il Safe|other:…}`); a sign-in's unnamed site and a delegated
account's unnamed target are `phrase` (not `name`).

`@who` is a context value: it is always available and is not one of the message's slots. A
selector without the case it needs falls to `other`. With no `other` it says nothing, and the
lint stops that before a reader sees it.

Your plural selectors must list every category `Intl.PluralRules` has for your locale: ru `one
few many other`; fr, es-MX, it and pt-BR `one many other` (in fr and pt-BR, 0 and 1.5 are
`one`); en, de and tr `one other`; zh-*, ja, ko, vi and id only `other`. Use `=0` for a natural
"none left" sentence.

The counter belongs to your noun, not to the number: "호출 {n}건", "{n} 件の呼び出し", "{n} 笔交易".

### 4.3 Word forms

`{x:gen}` asks for a form of the word in slot `x` (`gen`, `dat`, `acc.def`… you name the forms).
This works only for Elume's own closed words (`words.<k>.ts`) and the words of your other
tables. Give each word its forms:

```ts
Message: { base: 'сообщение', gender: 'n', forms: { gen: 'сообщения', dat: 'сообщению' } },
URI: { base: 'URI', indeclinable: true }, // every form is the base form, on purpose
```

If any template asks for a form, every word in the table must have it (or be declared
`indeclinable`). A missing form fails the gate; the base form is never used silently.

### 4.4 Lists and the typography pass

A list of nouns arrives already joined by `Intl.ListFormat` in your locale: "A, B и C", "A、B
和 C", "A, B ve C" (Spanish "y" becomes "e" before an i- sound by itself). Never write a literal "and"
between slots. A list of clauses is joined by your `seps.And` (`words.<k>.ts`). A count arrives as a
number: give its noun a plural selector (§4.2), never "transaction(s)".

Every number is grouped, four digits included (`useGrouping: 'always'`: format/amount.ts `groupInteger`, the
count a template receives, token amounts, blocks, nonces, durations). Only Italian differs from `Intl`'s default
here: CLDR `it` prints "1234" (minimum grouping digits 2), but a token amount beside it reads "1.234 USDC", so
`it` shows "1.234" everywhere on a page, as Italian financial interfaces do (docs/locales/style/it.md). Never
format a number in a table by hand with `toLocaleString`; pass the number.

After the slots are filled, a typography pass runs on each sentence, driven by your registry row:

- zh-CN, zh-TW and zh-HK get a space where Han meets a Latin letter or a digit; ja and ko get no
  inserted space;
- fr gets U+00A0 before `:` and U+202F before `; ! ?` (also in a template table's fixed strings, the
  ones shown as they are, and in the brief's separators);
- a third party's words get your quotation marks;
- an amount's number and symbol are always joined by a no-break space.

Don't hand-space your own punctuation: write `Attention: …` and the pass makes it `Attention :`.

### 4.5 The lint

The lint (`src/lib/locale/text/lint.ts`, with your `rules/<code>.ts`) fails a template when:

- a cited slot is followed directly by a suffix or particle: tr `{x}'ye`, ko `{x}를` or `{x} 를`,
  ru `{x}-у`, de `{x}s`, id `{x}-nya`;
- a cited slot follows an elided article: fr `l'{x}`, it `dell'{x}` (or, where your rules say so, any article
  or contraction that guesses the value's gender). A slot that holds a moment is exempt: a date always starts
  with its day, so its article is your language's own ("hasta el {time}", "jusqu’au {time}", "bis zum {time}").
  The time slots are listed by template in `locale-files.ts` `TIME_SLOTS`; a core message's nested `{until}` or
  `{deadline}` is a date only inside a case of its own selector other than `TimeNeverLargest` (it may be "never
  (the largest uint48)"), so write the article there;
- a plural selector lacks one of your categories;
- a selector lacks a case the English template selects on, and has no `other`;
- a word form is asked for that a word lacks;
- your punctuation is hand-spaced.

## 5. Plain-text tables

The interface tables (`ui/i18n/**`) and the plain glosses (`brief/plain/<k>.ts`) are text shown
as written. A brace is a brace there ("Safe{Wallet}"). Entries that take a value are functions;
keep their arguments and return your sentence. Use the helpers in `ui/i18n/format.ts` and
`#lib/locale/format.ts` (`Intl` plurals, numbers, dates and lists) instead of joining words by
hand.

## 6. Rules for writers

> Write the sentence so that every inserted value could be replaced by any other value of its
> kind (another token, another address, another protocol name, another number) and the sentence
> would still be grammatical without changing a letter around it. Put a noun of your language in
> front of the value when the grammar needs something from it: "the contract X", "the address X",
> "the token X", "the network X", "the amount X". Never inflect, decline, suffix, transliterate or
> capitalise a value. When a sentence cannot be built that way, turn it into a label and a value.

Only these may take a form: Elume's own closed words (with forms in your table), counts (plural
selector), the perspective (selector) and lists (`Intl.ListFormat`). Everything else is cited.

More rules:

- **No verdict.** Don't write that something is safe, legitimate, dangerous or a scam, and don't
  write "don't sign" or "nothing to worry about". State what was read and how it is known. List
  your language's verdict phrasings in `rules/<code>.ts` `verdicts`, together with the
  disclaimers Elume itself uses ("this is not a finding that the request is safe") in
  `disclaimers`, so the gate holds every string to the list.
- **Undetermined is never "none".** "Not determined" and "none found" are different statements.
- **The money words stay exact.** "At least" and "at most" never swap. "Unlimited" never becomes
  "no time limit". Keep a token amount as number + symbol.
- **No large-number abbreviations** (k, M, 万, tỷ): write the amount in full.
- **Times** are the reader's zone with its UTC offset, from the formatting module. Never write a
  city or country label.
- **One word for one thing.** Keep a glossary for your locale: spender, signer, allowance,
  simulation. Use the same word everywhere.
- **No English fallback.** A string you have not written yet is a type error or a failing gate.
  The page never shows English in its place.

## 7. The AI sentence for a locale

A served locale shows the AI block, and the API explains in it, only once its row in
`src/lib/locale/registry.ts` has `explains: true`. Before that, `aiTables: true` says its tables
are written: `ExplainKey` (the key of every table of the AI path, `Record<ExplainKey, …>`) then
includes it, so each table that lacks it is a compile error (`npx tsc --noEmit -p tsconfig.json`
lists them), while the page and the API still refuse it (`EXPLAIN_KEYS` lists only the shown ones;
the showcase scripts reach the written ones with `unshown`). zh-TW was the first after en and zh
(round 11; `aiTables: true`, not yet shown).

1. **Set `aiTables: true`** on the row; keep the type errors as the to-do list.
2. **Fill every table natively** from the locale's style guide (`docs/locales/style/<code>.md`) and its
   glossary, never by converting a neighbour (zh-TW is not zh-CN through OpenCC). Two kinds of entry:
   - words the writer or the checker reads (`server/ai/plain.ts` `PROMPT_WORDS`, `SECOND_WORDS`,
     `explain/plain-gold.ts` examples, `explain/plain-glossary.ts`, `explain/locales.ts`'s locale with its
     worked example and gist sentences, `server/ai/render.ts` `RENDER_LANG`, `server/ai/brief.ts`'s card
     words): they must read as the locale's own prose;
   - detectors of the model's sentence (concepts in `explain/repeats.ts`, verdicts, tone, padding,
     bounds, "unlimited said twice", expiry, `explain/validate.ts`, `server/ai/plain.ts`
     `GLOSSARY_NEVER`): cover what a writer of that locale actually writes. Generous for refusers.
3. **The language gate** (`explain/lang.ts`): a Traditional page refuses Simplified characters
   (`SIMPLIFIED_ONLY`) and the other region's terms (`REGION_TERMS`, one list per locale: zh-HK gets
   its own); `locale/rules/<code>.ts` holds the locale's verdict words for every string.
4. **Formats beside the card come from the card's helpers**, never from the model's habit:
   addresses through `format/address.ts` (`cardShortsOf`, `recastShorts`), times through
   `format/time.ts` (`utcTime` in the facts' `[TIMES]`, `recastTimes` on the page), amounts as the
   card's exact figure (`plain-facts.ts` `bound`). Nothing per locale to add here.
5. **Checks offline:** `npx vitest --run --project server src/lib/explain src/lib/server/ai src/lib/locale`
   (the prompt-language spec, the regression set, the gates). Add the locale's items to
   `server/ai/fixtures/plain-regression.json` (accepts and rejects).
6. **Measure live** (paid; stay within the round's cap): `SHOWCASE_LOCALES=<key> node
scripts/showcase/record.mjs --measure <ids>` (`SHOWCASE_MEASURE_REPEAT` for repeats). The bar is the
   basic cases' (round 9): every case with a sentence, each supported, one sentence, concise. Then a
   native-reading pass by a fresh reader who sees only the locale's text and the card; fix what it
   finds in the tables (patterns first), and measure again.
7. **Record the showcase** in that locale only: take `S/locks/snapshots.lock`, then
   `SHOWCASE_LOCALES=<key> node scripts/showcase/record.mjs --explain-only` (the other languages'
   recordings stay byte for byte).
8. **Ship:** `explains: true`; the specs that list the explaining locales (`explain.spec.ts`
   `localeTag`, `locales.spec.ts`), the OpenAPI `locale` description and `docs/api.md`'s enum (the
   enum itself follows `EXPLAIN_KEYS`), the locale's showcase sentences that point at the AI block
   (okx/utb "the AI explanation below…"), and the e2e that expects a preview locale without one.
