# Vendored: Lumen Code reference implementation (JavaScript)

- Repository: https://github.com/mondaylabsltd/lumen-code
- Pinned at tag **v1.2.2**, commit `5129501e822e7db60fb705c8475b46c486cf5abb`.
  (Read at `1547296d3bfd0d5475f40b2bcbe96f802416e45f`, the default branch on
  2026-11-20; `git diff v1.2.2 1547296 -- src/core` is empty.)
- Licence: MIT (text below).
- Protocol: `docs/PROTOCOL.md` of that repository; integration notes in
  `docs/guide/03-integration.md`. The project says there is no package to
  install: the code is taken from the repository at a pinned tag or commit.

## Files

Copied from `src/core/` into `vendor/`, read in full before copying (pure
computation: no network, no storage, no `eval`, no dynamic import):

| File          | Role                                   | sha256 of the upstream file                                        |
| ------------- | -------------------------------------- | ------------------------------------------------------------------ |
| `util.js`     | CRC-32/16, hash, PRNG                  | `796b1481191a8acde2cfe5c2feb3b24457977cdfba698bacf8d2ea89c405ecc1` |
| `layout.js`   | grid layout, header                    | `945139db38b1d6494ce33859a667c429760ece7852365f2be04eecdbb236903c` |
| `frame.js`    | packets, descriptor, codewords ↔ cells | `a061fc0436258e4bdd50e2ec9a8f98a3ff6d71715776db29430ae2d103280c29` |
| `rs.js`       | Reed–Solomon over GF(256)              | `5db2e6ea8397ed0ed44723bd7aed9f5527c61cc8467b2b8bf7a32e765d9b067d` |
| `fountain.js` | fountain code                          | `e0ff867714d6e49b8781a0668227c74bc8b7dd082a2b9030fa27a377a618a753` |
| `inflate.js`  | raw DEFLATE with an output limit       | `57cc0d047771346e7d2f16983ce0b45f09029a83839c1ef69eeebabcdc0f0fd0` |
| `transfer.js` | `Sender`, `Receiver`, `preparePayload` | `94f654d78ce38aa5e0a70cc44cfd8d47e40234ebb0a260d38f32760bd09433a2` |
| `render.js`   | frame → RGBA pixels (sender side)      | `3cb424c23148043977bd30e895690440a960c86fc79bdae794d7302641a5c423` |
| `scan.js`     | camera frame → codewords               | `6fe58031586d7cb124fa4a0ae965d3a224c786e3874722cc5c3bec2bac703315` |

Not copied: `wasm-engine.js` (needs the separately built `lumen.wasm`), the
website's worker and receiver (`src/website/…`), tests and tools.

## Local modifications

- Three lines prepended to each file: `/* eslint-disable */`, `// @ts-nocheck`
  and a comment naming the source. Everything after line 3 is byte-identical
  to upstream (check: `tail -n +4 vendor/<file>.js | shasum -a 256`).
- `vendor/*.d.ts` are ours, not upstream's: types for the parts elume uses.
- `.prettierignore` lists `src/lib/lumen/vendor/` so the files stay verbatim.

## How elume uses it

- `receiver.ts`: `Scanner` + `Receiver` with the limit set to 1 MiB
  (`maxSize`), run in `scan.worker.ts` (fallback: the page itself).
- `validate.ts`: the received bytes must be UTF-8 JSON naming a signing
  method; the sender's file name is display text only.
- `sender.ts` / `LumenShow.svelte`: `Sender` + `Renderer` ("Show as Lumen
  Code"), C4 colours, 16% ECC, 12 frames per second.
- Tests: `lumen.spec.ts` (frames from the reference sender, through the
  scanner, back to the exact text; a transfer over the limit refused) and
  `src/routes/scan/scan.e2e.ts` (a recorded video decoded in the browser).

To update: fetch the new tag, read the diff of `src/core/`, copy the files,
re-add the three header lines, update the table and run the tests above.

## Licence

```
MIT License

Copyright (c) 2026 Lumen Code contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
