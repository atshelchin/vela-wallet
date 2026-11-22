# Translating sub3.dev

sub3.dev speaks 15 languages (`locales.ts`). English is the source; every other language is written so that its
native readers find nothing translated about it. How each language sounds (register, terms, punctuation) is fixed in
[STYLE.md](STYLE.md); this file is how the code works.

## Where the language comes from

| Pages                                                 | Language from                                                                           | English                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Home, `/docs`, `/stats` (content)                     | The path: `/ja/docs`, `/zh-tw/stats`. Prerendered once per language                     | No prefix: `/docs`                                  |
| `/checkout`, `/login`, `/connect`, `/dashboard` (app) | `?lang=` in the browser (`ja`, `zh-TW`, `pt`, `auto`, … matched loosely: `matchLocale`) | No `lang`: exactly as before                        |
| `/spec`, `/llms.txt`, `/spec.md`, `/examples.txt`     | —                                                                                       | English only, the single source of truth for agents |

`src/routes/+layout.ts` picks the language and loads its messages into `page.data.i18n`; `t()` reads them from there.

## Messages

`messages/<locale>/<area>.json`, one flat object per area:

| Area               | What                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `common`           | Header, footer, banners, language menu                                                                                        |
| `home`             | The home page, its flow diagram and the prompt people copy for their coding agent                                             |
| `docs`             | The /docs page around the guide (the guide itself is `src/lib/docs/human.<locale>.md`)                                        |
| `stats`            | /stats                                                                                                                        |
| `checkout`         | /checkout and what only it shows                                                                                              |
| `login`, `connect` | /login, /connect (the wallet bridge)                                                                                          |
| `wallet`           | Choosing and connecting a wallet, phone pairing, the site and merchant identity: shared by the hosted pages and the dashboard |
| `dashboard`        | /dashboard, the item editor                                                                                                   |
| `errors`           | Every error a person can see: `friendly()` and the errors thrown for people in `src/lib`                                      |

Keys are camelCase and say what the text is, not what it says: `payButton`, `upgradeConfirm`, not `pay20`. A key
belongs to one place; the same English in two places is two keys (translations may differ by context).

Beside each English area, `context/<area>.json` maps every key to a note for translators: where it appears, what
the placeholders are, and any limit ("button in the frozen checkout layout: keep within ~18 characters").

### Syntax

- **Placeholders**: `{name}`, filled by `t('area.key', { name })`. Translations keep every placeholder of the English
  and add none.
- **Counts**: an object of plural categories, chosen with `Intl.PluralRules` from the `count` parameter:
  `{"one": "{count} product", "other": "{count} products"}`. Each language gives the categories it has (Japanese
  only `other`; Russian `one`, `few`, `many`, `other`). `other` is always required.
- **Markup**: only `<strong>`, `<em>`, `<b>`, `<code>`, `<br>` and `<a href="{param}" …>`, rendered with
  `{@html rich('area.key', params)}` (parameters are escaped). A translation has exactly the tags of the English,
  possibly in another order. Prefer splitting a sentence into separate messages only when it must hold a component.
- **No concatenation of sentence parts.** Word order differs between languages: one message per full sentence or
  label, with placeholders, never `t('a') + value + t('b')`.

### Numbers, money and dates

Never format them by hand. From `#lib/i18n/index.ts`:

- `money(units, decimals)` — a USDC amount as dollars in the reader's way: `$5.00`, `5,00 $`, `US$5.00`. `{ cut: true }` for balances
  (cut, never rounded up, to cents). Replaces `` `$${usd(units, decimals)}` ``.
- `number(n)` — counts: `1,234` / `1.234` / `1 234`.
- `date(seconds)` — dates. Replaces `format.ts`'s `date()` on the pages.
- `normalizeAmount(text)` — an amount someone typed (`5,50` in German) before `parseUsd`.

Pass formatted values into messages as placeholders: `t('dashboard.feeShort', { fee: money(f, dec) })`.

Kept as they are, in every language: `sub3`, `USDC`, `Arc`, `Arc Mainnet`, `Arc Testnet`, `Base`, wallet and product
names (MetaMask, Vela), addresses, transaction hashes, handles (`@acme`), product keys (`acme/app`), code, URLs.

## Writing code that shows text

- `import { t, rich, money, number, date, locale } from '#lib/i18n/index.ts'` in components and in `src/lib` code
  that produces text for people.
- Links: `localHref('/docs')` for the content pages, `appHref('/dashboard')` for app pages (`#lib/i18n/links.ts`),
  so a reader stays in their language.
- Page titles and descriptions of content pages go through `<Seo>` (`#lib/components/Seo.svelte`), with `path`.
- `aria-label`, `title`, `placeholder` and `alt` are text too.
- Not translated: `console` output, `Error` messages that only developers see, analytics names, storage keys, and
  anything sent to the API or a wallet (SIWE messages, EIP-712 documents).

## Checks

`src/lib/i18n/catalog.test.ts`, run with the unit tests: every language has every key, the same placeholders and
tags as the English, `other` for every count, no empty text, and no key the English lacks; each translated guide has
the headings of the English one, in order.

## Notes for translators (beyond `context/*.json`)

- **Placeholders a page splits at** must appear exactly once: `{origin}`, `{site}`, `{url}` in the wallet, login and
  connect consent and status sentences; `{address}` in `checkout.sameAddressBody` and `checkout.forSomeoneElse`. The
  page puts a styled element where the placeholder is.
- **Counts**: the plural form is chosen from `count`; the number shown is a separately named, already formatted
  placeholder (`{payments}`, `{credits}`, `{products}`, …) that must appear in every form, singular included.
  In `stats.merchantsNote`, `{count}` only chooses the form; `{products}` is what is shown.
- **Already formatted values**: `{price}`, `{amount}`, `{fee}`, `{percent}`, `{flat}`, `{balance}`, dates and counts
  arrive written the reader's way. Never type a number or a currency sign of your own next to them.
- **Fragments that fill other messages** (`dashboard.busy*` into `{action}`, `dashboard.globalsMerchants` /
  `globalsProducts` into `globalsLine`, checkout's fallback network phrases such as "the other network" into a
  network-name slot): complete phrases that must read naturally in that slot. In languages with case, choose
  wording that needs no inflection.
- **Words that must match each other**: `connect.emptyDetail`'s `<em>` and `wallet.phoneWalletName`;
  `errors.crossingOnItsWay`'s "Check payment" and `checkout.payCheck`; `stats.callFormulas` and the three card labels
  it names; "domain not verified" on the dashboard and at checkout; `wallet.consentPay`, `consentSignIn` and
  `consentManage` are one question on three pages.
- **Kept as they are**: "sub3 connect" (a product name), `units` at the start of `errors.unitsInvalid` (a link
  parameter), `{reason}` (the wallet's own words, possibly English: keep it at the end), arrows ↗ →, and the link
  attributes in `stats.verifyIntroLink` (the tests compare them).
- **`home.agentPrompt`** is the sentence a developer pastes into their coding agent; `{url}` is the English
  llms.txt. Write it as a developer in your language would talk to their agent.
- **Space**: the hosted pages (`checkout`, `login`, `connect`, `wallet`) have a frozen layout 440px wide, narrower on
  phones; the notes give limits (progress steps ~10 characters, main buttons ~30, the month buttons ~16). The home
  page's diagram labels never wrap. Byte limits in `errors` (64, 200) are UTF-8 bytes: a CJK character is 3.
- **The guide** (`src/lib/docs/human.<locale>.md`, from `human.md`): same headings in the same order and depth (the
  anchors stay English), every code block byte for byte as in English (comments included), every `%PRODUCTION_SITE%` /
  `%SANDBOX_SITE%` and URL unchanged. Translate prose, headings, tables and link texts.
