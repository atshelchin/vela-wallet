# Interface languages

The interface's words live here; components never hard-code them. The core's
own statements (titles, details, basis texts) are never translated: they are
shown verbatim in English, marked "Original (English)" in other locales.

- `en.ts` is the source of truth and defines the `Messages` type.
- One file per locale (`zh.ts`, …) typed as `Messages`: a missing or extra
  key is a type error.
- Anything with a number, a plural, a date or a value is a function using the
  helpers in `format.ts` (`Intl.PluralRules`, `Intl.NumberFormat`,
  `Intl.DateTimeFormat`, `Intl.ListFormat`), never string concatenation.
- The gist templates (`gist.templates`) are per locale: one function per
  `GistKind` returning a ticket's lines (where it runs, the action, the
  value(s), the other party, whose account, the expiry), each its parts in
  that language's order. `gist.roles` gives every `GistRole` its direction
  word. A kind this interface does not know yet reads as `Call`.
- `locales.ts` registers each locale (code, native name, direction, `Intl`
  tag, messages). `index.svelte.ts` picks one: `?lang=`, then the saved choice
  (localStorage `elume.lang`), then `navigator.languages`; it keeps
  `<html lang>` and `dir` in sync. `/embed` also takes `lang` in its message
  or fragment.

## Adding a language

1. Copy `en.ts` to `<code>.ts`, translate every value, type it `Messages`.
   Write each gist template (a ticket: the action word, the value lines,
   the other party with its direction word, the expiry) in that language's
   word order.
2. Register it in `locales.ts` (code, native name, `ltr`/`rtl`, `Intl` tag).
3. Run `vitest` (`i18n.spec.ts` checks keys, templates and roles) and
   `svelte-check`.
4. The AI explanation is separate: before a locale may be offered in the
   explanation's language list, `src/lib/explain/locales.ts` needs an entry
   for it in `EXPLAIN_LOCALES` (with its tests). The interface offers only
   the locales both lists have (`isExplainLocale`).
