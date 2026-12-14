# Grammar: what the message system must express so inserted values stay grammatical in 15 languages

Every example uses a real Elume template, cited by file. The `Intl` facts below were run in Node
with ICU 78.2. Browsers ship different ICU versions, so the tests must pin the outputs Elume relies
on (see §9 and process.md).

## 0. The principle

**Code chooses the meaning; each language chooses the words.** Today the brief's grammar lives in
TypeScript functions per language (`src/lib/brief/en.ts`, `zh.ts`: 307 functions). Those functions
decide which slot is present, whether an amount is unlimited, whose asset it is, and also how the
English or Chinese sentence is built. At 15 languages that becomes 15 copies of the same logic,
each able to drift. The fix:

1. **Variants are language-neutral and chosen in code.** `AllowUpTo` with a named owner, with an
   unnamed token, unlimited, once, revoke: each becomes a message id, or a typed selector value on
   one id. That choice is made once, in code, the same way for every locale.
2. **Templates hold all wording, with selectors for grammar only** (plural category, gender or
   case of an inserted word, perspective). A template never decides meaning.
3. **Inserted values sit in citation position** (§2) wherever possible, so most templates need no
   inflection logic at all.

## 1. Plural categories (CLDR, as `Intl.PluralRules` returns them)

| Locale                      | Categories               | 0        | 1   | 1.5       | 2       | 5     | 21      | 1,000,000 |
| --------------------------- | ------------------------ | -------- | --- | --------- | ------- | ----- | ------- | --------- |
| en, de, tr                  | one / other              | other    | one | other     | other   | other | other   | other     |
| es-MX, it                   | one / many / other       | other    | one | other     | other   | other | other   | **many**  |
| pt-BR                       | one / many / other       | **one**  | one | **one**   | other   | other | other   | **many**  |
| fr                          | one / many / other       | **one**  | one | **one**   | other   | other | other   | **many**  |
| ru                          | one / few / many / other | **many** | one | **other** | **few** | many  | **one** | many      |
| zh-CN/TW/HK, ja, ko, vi, id | other                    | other    | …   |           |         |       |         |           |

Consequences in Elume's real strings:

- `msg/en.ts` `BatchAtomic`: "The wallet must run all **{n} calls** together…". In ru, `{n}` selects
  one/few/many: "все {n} вызова" for 2–4 and "все {n} вызовов" for 5+. For 21 the form is
  "21 вызов", but a batch of 21 with "все" ("all 21") then reads "все 21 вызов". The template
  needs a selector, not a fixed noun. In ja and zh the counter is the problem instead (§6). In tr
  the noun stays singular after a numeral ("3 çağrı", never "3 çağrılar"), so tr needs no selector
  but must not copy the English plural.
- `msg/render.ts:92-104` `duration()`: hand-pluralised `n day(s)`. ru needs "1 день / 2 дня / 5 дней /
  1,5 дня". **Use `Intl.NumberFormat(…, { style: 'unit', unit: 'day', unitDisplay: 'long' })`**,
  which carries CLDR's plural forms for every one of the 15 locales, instead of hand tables.
- `src/lib/brief/en.ts:18` `count(n, one, many)` and `spanEn` ("4 hours", "3 days"): same fix.
- `ui/i18n/en.ts:871,883,894` `n === 1 ? '1 point' : …` ("points"). In fr and pt-BR, **0 is
  singular** ("0 point", "0 ponto"). The usual product answer is a dedicated zero string ("Plus aucun
  point", "Nenhum ponto restante"), which the format must allow: an exact-match `0` variant before
  the plural categories.
- `msg/en.ts` `DescriptorPathsUnshown*`: "{paths} **is** …" and "{paths} **are** …" are two ids
  today, so the core splits plural by id. That works for en only. The shell should get one id with
  a `Count` slot, and each locale selects.
- `card.ts` `moreTokens: (n) => '+${n} 种代币'`, `moreMembers: (n) => '另有 ${n} 个'`: every one
  needs the selector.
- **"many" in es, it, pt, fr only for exact millions** ("1 millón de tokens", "1 million de
  jetons"). Elume's counts never reach a million, but an amount label might ("1 000 000 de
  points"). Writers must fill `many` or the tests must prove it never fires.
- Fractions: ru `1,5` is `other` ("1,5 дня"), fr and pt-BR `1,5` is `one` ("1,5 jour"). Amounts
  are not counted nouns in Elume (the symbol follows the number, §5), so this matters only for
  durations and "points".

**Requirement R1:** every message with a `Count`, `Duration` or `Bytes` slot can select on the CLDR
category of that slot, plus exact matches (`=0`, `=1`). The type check fails if a locale's template
omits a category its `Intl.PluralRules` returns (generate the required set from `Intl`).

## 2. Inserted names, symbols and addresses: keep them in citation position

Elume inserts six kinds of values into sentences: **addresses** (`0x8c79…b9A9`), **token symbols**
(`USDT`), **protocol or contract names** (`Permit2`, `Uniswap`, `DexRouter`), **network names**
(`Base`, `Arbitrum One`), **amounts** (`128.81 USDT`), and **third-party quotes** (a revert reason
"Min return not reached", a descriptor's label).

Each language wants something from the word in that slot:

| Language          | What it wants from an inserted word                                                   |
| ----------------- | ------------------------------------------------------------------------------------- |
| ru                | case ending (dative "контракту", genitive "токена")                                   |
| de                | article + case ("dem Vertrag", "des Tokens")                                          |
| fr, it, es, pt-BR | article + gender + contraction / elision ("au contrat", "dell'indirizzo", "do token") |
| tr                | case suffix in vowel harmony with the word's pronunciation ("Permit2'ye", "USDT'yi")  |
| ko                | particle chosen by the word's last sound (을/를, 이/가, (으)로)                       |
| ja, zh, vi, id    | nothing morphological, but classifiers and word order (§6)                            |

**None of these can be computed reliably from a Latin token.** How do you read "USDT"? "0x8c79…b9A9"?
Is "Permit2" masculine?

**The rule (R2): the value follows a head noun in the language, and the head noun carries the
grammar.** The inserted value stays in its dictionary form, like a label.

| Real template (source)                                                                                  | Problem                                                     | Citation-position pattern                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `brief/en.ts:64` "You allow **${who}** to spend up to ${amt} ${ofWhom()}."                              | ru dative, de dative, tr dative suffix, ko subject particle | ru "Вы разрешаете **контракту** Permit2 / **адресу** 0x8c79…b9A9 тратить до {amount}"; de "Sie erlauben **dem Vertrag** Permit2 …"; tr "**Permit2 sözleşmesine** … harcama izni veriyorsunuz"; ko "**Permit2 컨트랙트가** … 옮길 수 있도록"; ja "Permit2 **に**" (no allomorphy, safe) |
| `brief/en.ts:77` "You revoke **${who}’s** access to ${asset}."                                          | possessive on the inserted value                            | de "Sie widerrufen den Zugriff **von** {who}" / "des Vertrags {who}"; fr "l'accès **du contrat** {who}" (avoids "d'Uniswap" vs "de Permit2"); tr "**{who} adresinin** erişimini geri alıyorsunuz"; ko "{who}**의**" (의 is invariant, safe)                                            |
| `brief/en.ts:38` `whose = ${o}’s` ("the Safe 0x…’s implementation")                                     | English possessive                                          | Every language: "the implementation **of the Safe** {o}" built in the template, never a suffix on `{o}`                                                                                                                                                                                |
| `msg/en.ts` `BatchRunAccountDelegated` "The account runs code delegated **to {delegate}**."             | ru dative, tr dative, ko particle                           | ru "…код, делегированный **адресу** {delegate}"; tr "**{delegate} adresine** devredilmiş kod"; ko "**{delegate} 주소에** 위임된 코드"                                                                                                                                                  |
| `msg/en.ts` `CapabilityPaymaster` "…use the paymaster **at {host}**"                                    | prepositions and articles                                   | fr "le paymaster **à l'adresse** {host}"? No: `{host}` is a host name, so "le paymaster **du service** {host}"; de "den Paymaster **unter** {host}" (unter + host is idiomatic for URLs)                                                                                               |
| `msg/en.ts` `ChosenChainDiffers` "The request names **chain {request}**; you chose **chain {chosen}**." | already in citation position                                | Model case: the noun "chain" carries everything                                                                                                                                                                                                                                        |
| Gold `approve` (`plain-gold.ts:79`) "You approve **Permit2** to move **your USDT**…"                    | ru "ваши USDT" (plural pronoun with an indeclinable symbol) | ru "ваши **токены** USDT"; de "Ihre USDT" works (indeclinable, plural reading); fr "vos USDT" is common in French crypto writing (see `locales/fr.md` §4)                                                                                                                              |

**The exceptions, where the value itself must agree, and what to do about each:**

1. **Closed-set words (`MsgWord`, 91 words, `msg/words.ts`)** such as `Message` "message" and `Call`
   "call", inserted into templates. These are Elume's own words, so give each word, per locale, its
   **gender and its case forms** (ru 6 cases × 2 numbers, de 4 cases plus article, fr/es/it/pt
   gender plus elision class, tr the suffix-ready stem). The template selects
   `{word :case=dative}` or `{word :article=definite}`. That is cheap (91 words) and exact.
2. **Quote attributions (`QUOTE_BY`, 9)**: "the node’s words", "the contract’s words" are inserted as
   noun phrases. Same treatment as 1, or better: make them a fixed label outside the sentence
   ("Node:" + quote).
3. **Nested messages (`MsgValue.Nested`)**: a sub-message inserted into another. It must be a clause
   (a complete statement), never a noun phrase that needs a case. Enforce this with a flag on the
   message id (`kind: clause | phrase`). A `phrase` can be nested only where the parent declares
   the case it wants, and each locale's phrase template then provides that case.
4. **Lists (`MsgValue.List`, `SEPS`)**: see §7.
5. **Turkish and Korean after amounts**: "100 USDT'yi gönderiyorsunuz" / "100 USDT를 보내요". Use the
   head-noun pattern ("{amount} tutarında", "{amount}만큼"), or put the amount in a label ("Tutar:
   {amount}").
6. **Personal and protocol names from identity data** (`identity/name.ts`): the zh path already
   rewrites "A's B" → "A 的 B" (`zhProtocol`). For other languages, treat a protocol name as an
   indeclinable proper noun after a head noun ("le protocole Aave", "протокол Aave").
   Transliterating names is never allowed.
7. **German compound formation with a value**: never "Permit2-Genehmigung" built from a slot. Write
   "die Genehmigung für Permit2".

**Requirement R2:** the format can mark a slot `:cite` (default: inserted as is, never inflected) and
a Word slot with a grammatical request (`:case`, `:article`, `:number`). Locale metadata for the 91
words carries the forms. A lint fails any template where a non-Word slot is directly followed by a
suffix-like token (tr `'`+letters, ko particle syllables 을를이가은는와과으로로, ja nothing). The
list of particles per locale is in `locales/ko.md` §4 and `locales/tr.md` §4.

## 3. Turkish: suffixes, vowel harmony and the apostrophe

- Suffixes on proper nouns, abbreviations and numbers are separated by an apostrophe and follow the
  **pronunciation**: "USDT'yi" (read _u-se-de-te_), "ETH'yi"/"ETH'i" (readers differ),
  "Permit2'ye" (_iki_), "5'i" (_beş_), "6'yı" (_altı_), "10'u" (_on_).
- Even trusted Turkish products get it wrong: Paribu prints both "token’i" and "token’ı" (quotes in
  `locales/tr.md` §2). Computing it for arbitrary symbols and `0x…` addresses is impossible.
- **Rule**: never attach a suffix to a slot. Use a head noun (sözleşme, adres, token, ağ, tutar):
  "Permit2 sözleşmesine", "0x8c79…b9A9 adresine", "Base ağında", "128,81 USDT tutarında". Where the
  only natural sentence needs a suffix on the value (rare), rewrite the sentence as a label plus
  value.
- Case mapping: `'i'.toLocaleUpperCase('tr')` is `İ`. A sentence that starts with an inserted
  lowercase word must not be capitalised by code (`brief/index.ts:1176` capitalises the first
  letter: `t.charAt(0).toUpperCase()`). That is wrong for tr ("uniswap" → "Uniswap" is fine, but
  "i" → "I" is wrong), and in all languages it must never touch a slot value ("wif" → "WİF" in tr
  with `text-transform: uppercase`). Capitalise only template text, and use `toLocaleUpperCase(tag)`.

## 4. Korean particles and the "(으)로" problem

Summary (details and the reading table in `locales/ko.md` §4): 은/는, 이/가, 을/를, 와/과, (으)로 and
the copula 이에요/예요 depend on whether the preceding syllable has a final consonant. (으)로 is
special: after ㄹ it takes 로. Digits are read in Sino-Korean: 1 일 (ㄹ → "1로"), 3 삼 → "3으로",
2 이 → "2로". Latin symbols are read letter by letter (USDT 유에스디티, vowel), and hex is
unpredictable. The slashed forms 을(를) and (으)로, which MetaMask ko uses throughout, are always
correct but read as machine-made.

**Rule**: strategy (c) of `locales/ko.md`. A fixed noun carries the particle ("Permit2 컨트랙트가",
"USDT 토큰을", "{network} 네트워크로", "호출 {n}건을"), or the value is followed by an invariant
particle (에, 에게, 에서, 의, 도, 까지, 부터). Inserted spaces: the zh renderer's CJK–Latin spacing
must be **off** for ko. "USDT 를" with a space is an error; "USDT 토큰을" is right.

The brand name too: the owner must fix one Korean reading of "Elume" (일룸 vs 엘루미), which
decides "Elume은" vs "Elume는". Until then, avoid a particle after the brand.

## 5. Word order with amounts, symbols and currencies

- **Token amounts are always number + no-break space + symbol in all 15 locales** ("0,5 ETH", "128,81
  USDT", "0.5 ETH", "1 234,5 USDC"). No locale puts a crypto ticker before the number. The
  renderer must join them with U+00A0. Today `msg/render.ts:115` uses a normal space.
- **Fiat** (if Elume ever shows it): use `Intl.NumberFormat` currency style. It decides "US$ 1.234,50"
  (pt-BR), "1 234,50 $US" (fr), "$1,234.50" (en), and so on. Never hand-place `$`.
- **Percent**: `tr` puts the sign first ("%24,6"), fr/de/ru use a no-break space ("24,6 %"). Use
  `Intl`'s percent style. Never write `${n}%`.
- **Qualifiers** (`format/gist-amount.ts`): "about / at least / at most / unlimited / raw units / N
  more". Each is a template around the amount, and word order differs: ja "128.81 USDT以上" (after),
  ko "최소 128.81 USDT" or "128.81 USDT 이상", tr "en az 128,81 USDT", ru "не менее 128,81 USDT",
  de "mindestens 128,81 USDT", fr "au moins 128,81 USDT". **"at least" and "at most" are
  money-critical**: the meaning check (process.md §3) verifies each locale's qualifier against the
  typed flag (`a.at_least`, `a.at_most`), and a forbidden-confusion list catches errors like ja
  "以下" vs "未満" (≤ vs <) and ru "до" (up to, inclusive in usage) vs "менее" (less than).
- **"≈"**: keep the symbol "≈" before the number in every locale, or use the locale's "about" word.
  Never "~" (in ja, "〜" means a range).
- **Large-number words**: never abbreviate amounts. id "M" means _miliar_ (10⁹), vi "T" means _tỷ_
  (10⁹), zh/ja "万/億" are 10⁴/10⁸. The AI checker's magnitude regex (`explain/amounts.ts:252`)
  must know each locale's words if the writer may use them. Recommendation: the writer may not.

## 6. Counters and measure words (zh, ja, ko, vi, id)

- zh: "这 {n} 个调用" (calls), "{n} 笔交易" (transactions), "{n} 种代币" (token kinds), "{n} 枚" for
  NFTs? zh-CN uses 个/枚 inconsistently: pick one per noun in the glossary.
- ja: "{n} 件の呼び出し" or "呼び出し {n} 件". The native label order is noun + number + counter.
  "{n} 個" for tokens, "{n} 件" for transactions and calls, "{n} 回" for repetitions (`locales/ja.md`
  §4). The NFT counter is unverified.
- ko: noun + number + counter ("호출 3건", "토큰 3개"), no space before the counter, no 들 after
  a counted noun.
- vi: classifiers "giao dịch", "lệnh gọi" ("3 lệnh gọi"), no plural marking.
- id: no plural after numerals ("3 panggilan", never "3 panggilan-panggilan"), no reduplication in
  UI.

**Requirement R3:** the counter belongs to the template's noun (the writer's choice), never to the
renderer. The `Count` slot is a plain number.

## 7. Lists

- `msg/words.ts:235` `SEPS.And = ', and '` / zh '，以及'; `Layers.svelte:670` joins with
  `i18n.code === 'zh' ? '、' : ', '`. **Use `Intl.ListFormat`** (conjunction / disjunction / unit).
  It gives "USDC、Permit2和ETH" (zh-CN), "USDC、Permit2及ETH" (zh-HK), "USDC、Permit2、ETH" (ja),
  "USDC, Permit2 및 ETH" (ko), "USDC, Permit2 ve ETH" (tr), "USDC, Permit2 et ETH" (fr, no serial
  comma), "USDC, Permit2, dan ETH" (id).
- Spanish "y → e" before an _i-_/_hi-_ sound and "o → u" before an _o-_/_ho-_ sound: ICU handles
  it ("USDC e Ithaca"), but per `locales/es-MX.md` it misses an accented "Í", and hand-written
  templates never switch. Always use `ListFormat`, never a literal " y ".
- Korean 와/과 ("A와 B") depends on the final sound again. `ListFormat` ko uses "및", which is
  invariant and right for UI.
- CJK lists of Latin items: ICU puts no space around "和" ("Permit2和ETH"), while zh-CN's house
  style spaces Han–Latin boundaries ("Permit2 和 ETH"). The spacing pass must run after
  `ListFormat`, and only for zh-CN/TW/HK.

## 8. Quotation marks, spacing, punctuation

| Locale                       | Primary quotes                                                                                 | Nested | Colon / ? ! ;                            | CJK–Latin space                                                                        | Notes                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | ------ | ---------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| en                           | “ ”                                                                                            | ‘ ’    | no space before                          | —                                                                                      |                                                                                                              |
| zh-CN                        | “ ”                                                                                            | ‘ ’    | full-width ：？！；，。                  | **space** (house style)                                                                | `terms.spec.ts` forbids 「」 for zh-CN: keep                                                                 |
| zh-TW                        | 「 」                                                                                          | 『 』  | full-width                               | half-width space (the guide's choice; Apple TW writes none, see `locales/zh-TW.md` §5) | the zh-CN 「」 ban must not apply                                                                            |
| zh-HK                        | 「 」                                                                                          | 『 』  | full-width                               | as zh-TW                                                                               |                                                                                                              |
| ja                           | 「 」                                                                                          | 『 』  | full-width 。、：（）                    | **no space** (MetaMask ja: 1,081 joins without, 15 with)                               |                                                                                                              |
| ko                           | " " or ‘ ’ (products mostly use " ")                                                           |        | ASCII punctuation with spaces            | words are space-separated anyway. **No space before a particle**                       | `word-break: keep-all`                                                                                       |
| vi, id, tr, es-MX, pt-BR, it | vi/id/tr “ ”; es-MX “ ” («» rare in MX); pt-BR “ ”; it « » or “ ” (choose per `locales/it.md`) |        | no space before                          | —                                                                                      | es: ¿ ¡                                                                                                      |
| fr                           | « » with **U+202F inside**                                                                     | “ ”    | **U+202F before ; ! ?**, U+00A0 before : | —                                                                                      | `locales/fr.md` §5: observed French crypto sites do not use U+202F. Elume should, as typographic correctness |
| de                           | „ “                                                                                            | ‚ ‘    | no space before                          | —                                                                                      |                                                                                                              |
| ru                           | « »                                                                                            | „ “    | no space before                          | —                                                                                      |                                                                                                              |

**Who inserts the space**: never the writer by hand, never the code around a slot. The renderer
applies a per-locale typography pass after slots are filled: CJK spacing for zh-*, NBSP before
`: ; ! ?` for fr, NBSP between number and unit, and quote marks for `Quote` parts chosen by
locale (`msg/render.ts:241` `quoted` is “…” for all today). The pass is unit-tested per locale.

German compounds and Russian long words: the text is right, but layout breaks it (process.md §5).

## 9. Numbers, dates, times and **which time zone**

**Numbers** (ICU 78.2): grouping and decimal separators:

- en, zh-*, ja, ko, es-MX: "1,234,567.5"
- vi, id, tr, pt-BR, de, it: "1.234.567,5"
- fr, ru: "1 234 567,5" (fr uses U+202F, ru U+00A0)

Two traps: `it` does not group four-digit numbers ("1234,5"; `locales/it.md` recommends
`useGrouping: 'always'` for amounts), and es-ES (not a target) does not group four digits either.
**The AI checker's number regex (`explain/amounts.ts:25`) must be per-locale before any
decimal-comma locale gets AI sentences.**

**Dates and times** (`dateStyle: long, timeStyle: short`):

| Locale                | ICU output                                               | House choice                                                                  |
| --------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------- |
| en                    | November 22, 2026 at 11:05 PM                            | 24h ("22:05") as today. Decide US vs UK date order (`locales/en.md`)          |
| zh-CN                 | 2026年11月22日 23:05                                     | as is                                                                         |
| zh-TW                 | 2026年11月22日 晚上11:05                                 | 24h is acceptable and common in crypto UIs. Recommend 24h, `hourCycle: 'h23'` |
| zh-HK                 | 2026年11月22日 下午11:05                                 | same                                                                          |
| ja                    | 2026年11月22日 23:05                                     | as is                                                                         |
| ko                    | 2026년 11월 22일 **PM** 11:05 (ICU 78; older ICU "오후") | **24h** to avoid the ICU drift (`locales/ko.md`)                              |
| vi                    | lúc 23:05 22 tháng 11, 2026                              | explicit pattern "22/11/2026 23:05" (`locales/vi.md`)                         |
| id                    | 22 November 2026 pukul 23.05                             | as is (dot in time is the Indonesian standard)                                |
| tr                    | 22 Kasım 2026 23:05                                      | as is                                                                         |
| es-MX                 | 22 de noviembre de 2026 a las 11:05 p.m.                 | 24h is common on Bitso (`locales/es-MX.md`): use h23                          |
| pt-BR, fr, de, ru, it | 24h already                                              | as is                                                                         |

**Time zone: the truthful rule.** Today zh shows Beijing time and everything else UTC
(`format/time.ts`). The rule is `intl.startsWith('zh')`, so zh-TW and zh-HK would show
"北京时间". A locale is not a time zone: a Taiwanese user in Vancouver, a Russian speaker in
Almaty, a Spanish-language Mexican in Madrid.

Proposal:

1. **Show the reader's own zone, named.** Take the browser's zone
   (`Intl.DateTimeFormat().resolvedOptions().timeZone`) and always print the offset, which is
   unambiguous: "22:05 (UTC+8)". The long zone name is not reliable: CLDR names Mexico City
   "Центральная Америка, стандартное время" in ru, Vietnam "Indochina Time" / "Giờ Đông Dương", and
   zh-CN calls Taipei "台北标准时间". Never use a hand-coded city or country label like 北京时间 /
   台灣時間 / 日本時間 / hora del centro, and never a zone derived from the language.
2. **The server's first paint** has no zone. On the first visit it renders **UTC, labelled "UTC"**
   (true, if unfamiliar) inside `<time datetime="…">`, and the client re-renders in the browser's
   zone at hydration. The client then stores the zone in a cookie (`elume.tz`, IANA name), so later
   server renders use it directly and nothing changes on screen. Pages already hide until the
   language applies (`app.html` `lang-pending`), so the swap is invisible on the first visit too,
   if done in the same pre-paint step.
3. **Block-time facts** (a deadline in a signature, a block timestamp) are absolute instants. The
   reader's zone is right for them. Where a contract states a deadline in UTC, the tooltip shows
   UTC as well.
4. **zh-CN** keeps "北京时间" only when the browser zone is `Asia/Shanghai` (or `Asia/Urumqi`
   reports otherwise: use the offset). zh-TW and zh-HK **never** get a Beijing label.

## 10. Recommended message format

**Recommendation: keep the `Msg { id, slots }` design, and write every template, shell and core,
in Unicode MessageFormat 2 (MF2) syntax, compiled at build time into typed TypeScript functions.**

Why MF2 and not ICU MessageFormat 1 or an in-house syntax:

- MF2 is the Unicode CLDR standard (stable since LDML 46). Its `.match` selectors cover plural,
  exact numbers and arbitrary `select` (gender, case, perspective). Custom functions map one-to-one
  onto Elume's slot kinds (`:address`, `:amount`, `:hash`, `:quote`, `:word`, `:count`, `:time`,
  `:duration`). Translation tools increasingly read it. Verify the current support of the
  `messageformat` v4 package (the reference JS implementation) and the TC39 `Intl.MessageFormat`
  proposal before adopting.
- ICU MF1's nested `{n, plural, …}` is hard for writers and has no custom formatters.
- In-house syntax: Elume already has `{slot}` with typed slots (`msg/render.ts:pieces`). Extending
  it with selectors means re-inventing MF2. The one argument for in-house is bundle size and
  control. Compiling MF2 to plain functions at build time removes both concerns (no runtime parser,
  the types generated from `MSG_TABLE`).

Example: today's `BatchAtomic` in MF2, en and ru:

```
# en
.input {$n :count}
.match $n
*     {{The wallet must run all {$n} calls together: either all take effect or none does, with nothing else in between.}}

# ru
.input {$n :count}
.match $n
one   {{Кошелёк должен выполнить все {$n} вызов вместе: либо все вступают в силу, либо ни один, и ничего не выполняется между ними.}}
few   {{Кошелёк должен выполнить все {$n} вызова вместе: …}}
*     {{Кошелёк должен выполнить все {$n} вызовов вместе: …}}
```

(English needs no `one` variant only if the core never emits this id for a single call: the
compiler should require the `one` branch unless the id declares `n ≥ 2`. The ru wording is illustrative and must go through the process. "все 21 вызов" is grammatical
but stiff, and a writer may restructure to "Все вызовы ({$n}) должны…".)

A Word slot with a case request (ru, de):

```
.input {$what :word case=gen}      # MsgWord Message → "сообщения", Call → "вызова"
{{Текст {$what} не проверен.}}
```

and the perspective as a selector instead of `observerVoice` regexes (`brief/voice.ts`):

```
.input {$who :perspective}
.match $who
signer   {{Вы разрешаете контракту {$spender :cite} тратить {$amount}.}}
observer {{Отправитель разрешает контракту {$spender :cite} тратить {$amount}.}}
```

**What the compiler and tests enforce:**

- every locale has every id; every template uses exactly the id's slots (today's `msg.spec.ts`
  check, extended);
- every `.match` on a count covers that locale's CLDR categories;
- every Word selector requests a form that the locale's word table has;
- no slot is immediately followed by a suffix or particle (lint, §2);
- no literal locale punctuation is hand-spaced (the typography pass owns it);
- `:cite` slots are never transformed (case, capitalisation).

## 11. The authoring rule, stated for writers

> Write the sentence so every inserted value could be replaced by any other value of its kind
> (another token, another address, another protocol name, another number) and the sentence would
> still be grammatical without changing a letter around it. Put a noun of your language in front
> of the value when the grammar needs something from it: "the contract X", "the address X", "the
> token X", "the network X", "the amount X". Never inflect, decline, suffix, transliterate or
> capitalise a value. When a sentence cannot be built that way, turn it into a label and a value.

Listed exceptions where the template may ask for a form: Elume's own closed words (`MsgWord`, with
forms per locale), counts (plural selector), perspective (selector), and lists (`ListFormat`).
Everything else is cited.
