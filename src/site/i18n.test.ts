import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { LOCALE_CODES, LOCALES } from "../locale/locales.ts";
import { TEXT } from "./i18n/index.ts";
import { SITE_PAGES, type PageContext, type SitePage } from "./layout.ts";
import { PAGES } from "./pages.ts";
import { textOf, type VNode } from "./vnode.ts";

const en = TEXT.en.strings;
const keys = Object.keys(en);

/** What must survive translation unchanged, in the same number: code spans, slots, link targets, bold markers. */
const marks = (s: string) => ({
  code: (s.match(/`[^`]*`/g) ?? []).sort(),
  slots: (s.match(/\{[a-zA-Z]+\}/g) ?? []).sort(),
  links: (s.match(/\]\([^)]*\)/g) ?? []).sort(),
  bold: (s.match(/\*\*/g) ?? []).length,
});

/** Text outside code, as a reader sees it. */
function prose(node: VNode): string {
  if (typeof node === "string") return node;
  return node.tag === "code" || node.tag === "pre" ? " " : node.children.map(prose).join("");
}

describe("the site's text", () => {
  test("every locale has a file", () => {
    expect(Object.keys(TEXT).sort()).toEqual([...LOCALE_CODES].sort());
  });

  test("every key is used by the site's code: no dead strings", () => {
    const code = readdirSync(import.meta.dir)
      .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .map((name) => readFileSync(join(import.meta.dir, name), "utf8"))
      .join("\n");
    const unused = keys.filter((key) => !new RegExp(`\\b${key}\\b`).test(code));
    expect(unused).toEqual([]);
  });

  for (const code of LOCALE_CODES) {
    const { strings, sameAsEnglish } = TEXT[code];

    test(`${code}: every key, no other key, each a non-empty string`, () => {
      expect(Object.keys(strings)).toEqual(keys);
      for (const key of keys) expect(`${key}: ${typeof strings[key as keyof typeof strings]}`).toBe(`${key}: string`);
      for (const key of keys) expect(strings[key as keyof typeof strings].trim()).not.toBe("");
    });

    test(`${code}: code, slots, links and bold kept exactly`, () => {
      for (const key of keys) {
        expect({ key, ...marks(strings[key as keyof typeof strings]) }).toEqual({ key, ...marks(en[key as keyof typeof en]) });
      }
    });

    if (code !== "en") {
      test(`${code}: nothing left in English by accident`, () => {
        for (const key of keys) {
          const same = strings[key as keyof typeof strings] === en[key as keyof typeof en];
          expect(same && !sameAsEnglish.includes(key) ? `${key} is left in English` : "ok").toBe("ok");
          // A key listed as the same must really be the same.
          if (sameAsEnglish.includes(key)) expect(strings[key as keyof typeof strings]).toBe(en[key as keyof typeof en]);
        }
        // A whole English sentence of four words or more left in a value is a slip.
        const sentences = Object.values(en).flatMap((v) => v.replace(/`[^`]*`/g, "").match(/[A-Z][a-z]+(?: [a-z]+){3,}/g) ?? []);
        for (const key of keys) {
          const value = strings[key as keyof typeof strings];
          for (const sentence of sentences) expect(`${key}: ${value}`).not.toContain(sentence);
        }
      });
    }

    test(`${code}: every page of the site renders, with every slot filled and every link resolved`, () => {
      for (const page of Object.keys(SITE_PAGES) as SitePage[]) {
        const ctx: PageContext = { t: strings, locale: code, root: "", mark: "mark.svg" };
        const body = PAGES[page].body(ctx, "1.4.4", true);
        const text = body.map(prose).join("\n");
        expect(text).not.toMatch(/\{[a-zA-Z]+\}/);
        expect(text).not.toMatch(/\*\*|\]\(/);
        // The language menu names every language in that language.
        for (const other of LOCALE_CODES) expect(body.map(textOf).join("")).toContain(LOCALES[other].name);
      }
    });
  }
});
