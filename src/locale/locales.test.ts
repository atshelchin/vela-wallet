import { describe, expect, test } from "bun:test";
import { chooseLocale, LOCALE_CODES, LOCALES, matchTag, negotiate } from "./locales.ts";

describe("locales", () => {
  test("fifteen locales, each with its own name and lang", () => {
    expect(LOCALE_CODES.length).toBe(15);
    for (const code of LOCALE_CODES) {
      expect(LOCALES[code].code).toBe(code);
      expect(LOCALES[code].dir).toBe("ltr");
    }
    expect(new Set(LOCALE_CODES.map((c) => LOCALES[c].name)).size).toBe(15);
  });

  test("a tag names its locale; Chinese by script, then region", () => {
    const cases: [string, string | null][] = [
      ["en", "en"], ["en-GB", "en"], ["zh", "zh-CN"], ["zh-CN", "zh-CN"], ["zh-SG", "zh-CN"], ["zh-Hans", "zh-CN"],
      ["zh-TW", "zh-TW"], ["zh-Hant", "zh-TW"], ["zh-HK", "zh-HK"], ["zh-MO", "zh-HK"], ["zh-Hant-HK", "zh-HK"],
      ["ja-JP", "ja"], ["ko", "ko"], ["es", "es-MX"], ["es-AR", "es-MX"], ["pt", "pt-BR"], ["pt-PT", "pt-BR"],
      ["fr-CA", "fr"], ["de-AT", "de"], ["ru", "ru"], ["it-CH", "it"], ["tr", "tr"], ["vi", "vi"], ["id", "id"],
      ["nl", null], ["", null], ["not a tag!", null],
    ];
    for (const [tag, code] of cases) expect(`${tag} → ${matchTag(tag)}`).toBe(`${tag} → ${code}`);
  });

  test("the visitor's first language that matches wins; a remembered choice wins over all", () => {
    expect(negotiate(["nl-NL", "zh-TW", "en"])).toBe("zh-TW");
    expect(chooseLocale(["nl"])).toBe("en");
    expect(chooseLocale(["de-DE"], null)).toBe("de");
    expect(chooseLocale(["de-DE"], "ja")).toBe("ja");
    expect(chooseLocale(["de-DE"], "xx")).toBe("de");
  });
});
