import { describe, expect, test } from "bun:test";
import { LOCALE_CODES } from "../locale/locales.ts";
import { TEXT } from "./i18n/index.ts";
import { type PageContext, tx } from "./layout.ts";
import { securityBody } from "./security.ts";
import { textOf, type VElement, type VNode } from "./vnode.ts";

// The security page mirrors the threat table of DEPLOY.md §3: every row the site has words for is drawn.

function find(nodes: VNode[], tag: string, cls?: string): VElement[] {
  const out: VElement[] = [];
  const walk = (node: VNode) => {
    if (typeof node === "string") return;
    if (node.tag === tag && (cls === undefined || node.attrs.class === cls)) out.push(node);
    node.children.forEach(walk);
  };
  nodes.forEach(walk);
  return out;
}

/** The threats the site has words for: t1, t2, …, in order. */
const THREATS = Object.keys(TEXT.en.strings).filter((key) => /^t\d+$/.test(key));

describe("the threat table", () => {
  test("the site has words for ten threats, numbered without a gap", () => {
    expect(THREATS).toEqual(Array.from({ length: 10 }, (_, i) => `t${i + 1}`));
  });

  for (const code of LOCALE_CODES) {
    test(`${code}: one row for each, in order, with the browser extension's row whole`, () => {
      const t = TEXT[code].strings;
      const ctx: PageContext = { t, locale: code, root: "", mark: "mark.svg" };
      const table = find(securityBody(ctx, "1.4.4", true), "table", "threats")[0]!;
      const rows = find([table], "tbody")[0]!.children as VElement[];
      const words = (key: string) => tx(ctx, key as keyof typeof t).map(textOf).join("");
      expect(rows.map((row) => textOf(row.children[0]!))).toEqual(THREATS.map(words));
      // A browser extension that can change the page: a defence and what remains, both written out.
      const last = rows.at(-1)!.children.map(textOf);
      expect(last).toEqual([words("t10"), words("d10"), words("r10")]);
    });
  }
});
