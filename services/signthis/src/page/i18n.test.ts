import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { LOCALE_CODES, LOCALES } from "../locale/locales.ts";
import { CALL_NAMES, DICTS, format, type Plural, slots, stringsFor } from "./i18n.ts";
import { type Cell, lineAction } from "./card.ts";
import { allLines, functionName, readingOf, shownLines } from "./reading.ts";

const CATEGORIES = new Set(["zero", "one", "two", "few", "many", "other"]);

function isPlural(value: unknown): value is Plural {
  return typeof value === "object" && value !== null && "other" in value && Object.keys(value).every((k) => CATEGORIES.has(k));
}

/** Every leaf of a dictionary: "path" → a string or a plural. */
function leaves(value: unknown, prefix = ""): Map<string, string | Plural> {
  const out = new Map<string, string | Plural>();
  if (typeof value === "string" || isPlural(value)) {
    out.set(prefix, value);
    return out;
  }
  for (const [key, inner] of Object.entries(value as object)) {
    for (const [path, leaf] of leaves(inner, prefix === "" ? key : `${prefix}.${key}`)) out.set(path, leaf);
  }
  return out;
}

const slotSet = (leaf: string | Plural): string =>
  [...new Set(typeof leaf === "string" ? slots(leaf) : Object.values(leaf).flatMap((form) => slots(form!)))].sort().join(",");

const EN = leaves(DICTS.en);

/** Values that are the same in English and in every language: names and code. */
const SAME_EVERYWHERE = new Set(["appName", "op.abi", "op.packed", "op.keccak256", "op.sha256"]);

/** Values a language writes as English does, on purpose (a loanword, a shared technical term). */
const SAME_IN: Partial<Record<string, string[]>> = {
  de: ["speedUltra", "label.token", "label.guard", "label.handler", "label.index", "label.chain", "label.name", "label.text", "label.factory", "settings.version"],
  fr: ["message", "opaque", "tag.page", "op.call", "label.message", "label.module", "label.modules", "label.guard", "label.handler", "label.moduleGuard", "label.fallbackHandler", "label.site", "airkeysCompareSite", "settings.extension", "settings.version"],
  it: ["factory", "label.token", "label.factory", "label.index", "label.guard", "label.handler", "label.moduleGuard", "label.fallbackHandler", "label.account"],
  "es-MX": ["op.call", "label.token", "label.guard", "label.handler", "label.moduleGuard", "label.fallbackHandler"],
  "pt-BR": ["op.call", "label.token", "label.guard", "label.handler", "label.moduleGuard", "label.fallbackHandler", "label.site", "airkeysCompareSite"],
  tr: ["op.call", "domain", "label.token", "label.guard", "label.handler", "label.site", "label.fallbackHandler", "airkeysCompareSite"],
  ru: ["label.guard", "label.fallbackHandler"],
  vi: ["domain", "factory", "label.factory", "label.token", "label.module", "label.guard", "label.moduleGuard", "label.fallbackHandler"],
  id: ["domain", "factory", "label.factory", "label.token", "label.data", "label.module", "label.guard", "label.handler", "label.moduleGuard", "label.chain", "label.fallbackHandler"],
};

describe("dictionaries", () => {
  test("one dictionary per locale of src/locale", () => {
    expect(Object.keys(DICTS).sort()).toEqual([...LOCALE_CODES].sort());
  });

  for (const code of LOCALE_CODES) {
    const dict = leaves(DICTS[code]);

    test(`${code}: exactly the keys of English`, () => {
      expect([...dict.keys()].sort()).toEqual([...EN.keys()].sort());
      for (const [path, leaf] of EN) {
        expect(`${path}: ${typeof leaf === "string" ? "text" : "plural"}`).toBe(`${path}: ${typeof dict.get(path) === "string" ? "text" : "plural"}`);
      }
    });

    test(`${code}: the same slots as English`, () => {
      for (const [path, leaf] of EN) {
        const mine = dict.get(path);
        if (mine === undefined) continue;
        expect(`${path}: ${slotSet(mine)}`).toBe(`${path}: ${slotSet(leaf)}`);
      }
    });

    test(`${code}: a form for every plural category of the language, and no other`, () => {
      const wanted = new Intl.PluralRules(code).resolvedOptions().pluralCategories.slice().sort();
      for (const [path, leaf] of dict) {
        if (typeof leaf === "string") continue;
        expect(`${path}: ${Object.keys(leaf).sort().join(",")}`).toBe(`${path}: ${wanted.join(",")}`);
      }
    });

    if (code !== "en") {
      test(`${code}: nothing left in English unless it is meant to be`, () => {
        const allowed = new Set([...SAME_EVERYWHERE, ...(SAME_IN[code] ?? [])]);
        const same = [...dict].filter(([path, leaf]) => !allowed.has(path) && JSON.stringify(leaf) === JSON.stringify(EN.get(path))).map(([path]) => path);
        expect(same).toEqual([]);
      });
    }

    test(`${code}: every template fills, with no slot left over`, () => {
      const s = stringsFor(code);
      for (const [path, leaf] of dict) {
        const vars = Object.fromEntries(slotSet(leaf).split(",").filter(Boolean).map((name) => [name, `<${name}>`]));
        const forms = typeof leaf === "string" ? [leaf] : Object.values(leaf);
        for (const form of forms) {
          const out = format(form!, vars);
          expect(`${path}: ${/[{}]/.test(out) ? out : "ok"}`).toBe(`${path}: ok`);
        }
      }
      expect(s.lang).toBe(LOCALES[code].htmlLang);
    });
  }
});

/** An account executing `call` on itself, inside a hash: one of each call the vectors may not hold. */
const SELF = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
const OTHER = "0x3333333333333333333333333333333333333333";
const KEY = `0x${"11".repeat(32)}`;
const OWNER = `0x${"00".repeat(12)}${"22".repeat(20)}`;
const SAMPLES = (
  [
    ["setModuleGuard(address)", [OTHER]],
    ["addOwnerPublicKey(bytes32,bytes32)", [KEY, KEY]],
    ["addOwnerAddress(address)", [OTHER]],
    ["removeOwnerAtIndex(uint256,bytes)", ["1", OWNER]],
    ["removeLastOwner(uint256,bytes)", ["0", OWNER]],
    ["upgradeToAndCall(address,bytes)", [OTHER, "0x"]],
    ["upgradeTo(address)", [OTHER]],
    ["installModule(uint256,address,bytes)", ["1", OTHER, "0x"]],
    ["uninstallModule(uint256,address,bytes)", ["1", OTHER, "0x1234"]],
  ] as const
).map(([fn, args]) => ({
  name: `sample/${fn}`,
  recipe: { op: "keccak256", data: { op: "call", function: "execute(address,uint256,bytes)", args: [SELF, "0", { op: "call", function: fn, args }] } },
}));

/** Vela's requests in vectors/vela/: their recipes (an account founded with several passkeys holds createSigner). */
const VELA = readdirSync(join(import.meta.dir, "..", "..", "vectors", "vela")).map((file) => {
  const fixture = JSON.parse(readFileSync(join(import.meta.dir, "..", "..", "vectors", "vela", file), "utf8")) as { name: string; request: string };
  return { name: fixture.name, recipe: (JSON.parse(fixture.request) as { params: { challenge: unknown } }).params.challenge };
});

describe("a headline and rows for every recognised call, in every language", () => {
  const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[]), ...SAMPLES, ...VELA];
  const lines = vectors.flatMap((v) => {
    try {
      const r = readingOf(analyse(v.recipe).view);
      // A new account's setup runs first (its setup calls, SPEC §5), then the actions.
      return allLines(shownLines(r)).map((line) => ({ name: v.name, line }));
    } catch {
      return [];
    }
  });

  test("the vectors and samples hold every call the page has a headline for", () => {
    const seen = new Set(lines.flatMap(({ line }) => (line.kind === "call" ? [functionName(line.call)] : [])));
    for (const name of CALL_NAMES) expect(`${name} ${seen.has(name)}`).toBe(`${name} true`);
  });

  /** Every value a card's rows show, as text. */
  const shown = (cells: Cell[]): string[] =>
    cells.flatMap((cell) =>
      cell.kind === "hex" ? [cell.hex] : cell.kind === "amount" ? [cell.digits] : cell.kind === "plain" || cell.kind === "text" ? [cell.text] : cell.kind === "step" ? [cell.hex] : cell.kind === "list" ? shown(cell.cells) : cell.kind === "rows" ? shown(cell.rows.map((r) => r.cell)) : [],
    );

  test("the card leaves out no argument of a recognised call", () => {
    for (const { name, line } of lines) {
      if (line.kind !== "call" || line.call.function.source !== "page") continue;
      const values = shown(lineAction(line, null).rows.map((row) => row.cell));
      for (const arg of line.call.args) {
        if (arg.value.kind === "list") continue;
        expect(`${name}: ${values.includes(arg.value.display) ? "shown" : arg.value.display}`).toBe(`${name}: shown`);
      }
    }
  });

  for (const code of LOCALE_CODES) {
    test(code, () => {
      const t = DICTS[code];
      for (const { name, line } of lines) {
        if (line.kind !== "call" || line.call.function.source !== "page") continue;
        const fn = functionName(line.call) as keyof typeof t.head.calls;
        const headline = t.head.calls[fn];
        expect(`${name}: ${fn} ${typeof headline === "string" && headline.length > 0 ? "ok" : "no headline"}`).toBe(`${name}: ${fn} ok`);
        // A headline names the action; the values are in the rows, never in the headline.
        expect(slots(headline)).toEqual([]);
        for (const row of lineAction(line, null).rows) {
          if (typeof row.label === "string") expect(`${row.label}: ${typeof t.label[row.label]}`).toBe(`${row.label}: string`);
        }
      }
    });
  }
});

describe("the helpers", () => {
  test("plural forms by the language's rules", () => {
    const en = stringsFor("en");
    expect(en.count(en.t.bytes, 1)).toBe("1 byte");
    expect(en.count(en.t.bytes, 2)).toBe("2 bytes");
    const ru = stringsFor("ru");
    const forms = { one: "one", few: "few", many: "many", other: "other" };
    expect([1, 2, 5, 21, 22, 25].map((n) => ru.form(forms, n))).toEqual(["one", "few", "many", "one", "few", "many"]);
    // A form a dictionary does not have falls back to `other`.
    expect(en.form({ other: "x" }, 1)).toBe("x");
  });

  test("lists in the language's own way", () => {
    expect(stringsFor("en").list(["a", "b", "c"])).toBe("a, b, and c");
    expect(stringsFor("de").list(["a", "b"])).toBe("a und b");
    expect(stringsFor("zh-CN").list(["a", "b"])).toBe("a和b");
  });

  test("a slot without a value is an error, never a gap", () => {
    expect(() => format("to {to}", {})).toThrow();
    expect(format("{a}{b}", { a: 1, b: "2" })).toBe("12");
  });

  test("the acknowledgement names what it covers", () => {
    const s = stringsFor("en");
    const items = s.list([s.count(s.t.ackDangerous, 2), s.count(s.t.ackOpaque, 3)]);
    expect(s.text(s.t.ack, { items })).toBe("I have checked the 2 dangerous calls and the 3 opaque values and still want to sign.");
    expect(s.text(s.t.ack, { items: s.list([s.count(s.t.ackOpaque, 1)]) })).toBe("I have checked the opaque value and still want to sign.");
  });
});
