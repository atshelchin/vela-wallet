# Card fallback fonts: Chinese and symbols

The social-preview cards (`/og/*.png`) are drawn by `rust/vela-og` in Inter,
which covers every script the site is written in except Han.
For that, the Chinese locale has a pair of subsets here — `<locale>-400.ttf` and
`<locale>-700.ttf` — holding exactly the characters its cards use (the site ships English and
Simplified Chinese only — spec 111 D7):

| Locale | Font         |
| ------ | ------------ |
| `zh`   | Noto Sans SC |

`symbols-400.ttf` (Noto Sans Symbols 2, one weight drawn for both) holds the
few symbols any card uses that neither Inter nor the Chinese pair has — ✕, say.

They are cut by `rust/vela-og`'s own subsetter (`og_subset`), not fontTools:

```sh
bun run og:fonts
```

That reads every card's text, downloads the full fonts named in
`../fonts.json` once (into `node_modules/.cache/vela-og-fonts/`, each checked
against its pinned SHA-256), and rewrites the subsets. Run it after adding or
changing Chinese titles or descriptions, and commit the result. If you forget, the
build stops and names the characters the subsets lack.

Licences: SIL Open Font License 1.1 — `OFL-NotoSansCJK.txt` (Copyright
2014-2021 Adobe, with Reserved Font Name 'Source'; the subsets keep the fonts'
own name, Noto Sans) and `OFL-NotoSansSymbols2.txt`.
