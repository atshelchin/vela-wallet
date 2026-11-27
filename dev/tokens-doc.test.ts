// TOKENS.md lists exactly the table the page holds: regenerate it with `bun dev/tokens-doc.ts`.

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { KNOWN_TOKENS } from "../src/core/known-data.ts";
import { TOKENS_FILES, tokensDocument } from "./tokens-doc.ts";

const root = join(import.meta.dir, "..");

for (const lang of ["en", "zh"] as const) {
  test(`${TOKENS_FILES[lang]} is generated from the table`, () => {
    expect(readFileSync(join(root, TOKENS_FILES[lang]), "utf8")).toBe(tokensDocument(lang));
  });
}

test("every token's address is in the document", () => {
  const doc = readFileSync(join(root, "TOKENS.md"), "utf8");
  for (const token of KNOWN_TOKENS) expect(doc).toContain(`| ${token.symbol} | ${token.decimals} | \`${token.address}\` |`);
});
