# Interface languages

The interface's words live here; components never hard-code them. The core's
statements not yet typed as messages are shown verbatim in English, marked
"Original (English)" in other locales (until the core's catalogue covers them).

- `en.ts` is the source of truth and defines the `Messages` type.
- One file per locale (`<key>.ts`: `zh.ts`, …) typed as `Messages`: a missing or extra
  key is a type error.
- Anything with a number, a plural, a date or a value is a function using the
  helpers in `format.ts` (`Intl.PluralRules`, `Intl.NumberFormat`,
  `Intl.DateTimeFormat`, `Intl.ListFormat`), never string concatenation.
- The gist templates (`gist.templates`) are per locale: one function per
  `GistKind` returning a ticket's lines (where it runs, the action, the
  value(s), the other party, whose account, the expiry), each its parts in
  that language's order. `gist.roles` gives every `GistRole` its direction
  word. A kind this interface does not know yet reads as `Call`.
- The languages themselves are described once, in `#lib/locale/registry.ts` (code, URL prefix,
  native name, script, `<html lang>`, hreflang, fonts, number and date conventions, status:
  `live`, `preview` or `planned`). `locales.ts` joins each served locale to its message file.
- A page's language is its URL's: English at the root, every other locale under its prefix
  (`/zh-hans/…`; `#lib/locale/url.ts`, the `reroute` hook in `src/hooks.ts`). `?lang=` redirects
  there. Internal links go through `i18n.href(resolve(…))`. The header's language menu is links to
  the same page in each live locale. `/embed` takes `lang` in its query, message or fragment.
- Numbers, amounts, dates and times, lists and quotation marks: `#lib/locale/format.ts`
  (`numbers.ts` alone for server and AI code). Times are in the reader's zone with its offset.

## Adding a language

See `docs/locales.md`: the files a locale needs (one set, its writer's alone), the template
syntax, the gates (`npx vitest --run src/lib/locale`) and the writing rules.
