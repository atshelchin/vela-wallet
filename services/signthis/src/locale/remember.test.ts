import { describe, expect, test } from "bun:test";
import { chooseLocale } from "./locales.ts";
import { LOCALE_KEY, rememberedLocale, rememberLocale, type StorageLike } from "./remember.ts";

function memory(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const broken: StorageLike = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};

describe("the remembered language", () => {
  test("kept and read back under one key", () => {
    const storage = memory();
    rememberLocale(storage, "ja");
    expect(storage.data.get(LOCALE_KEY)).toBe("ja");
    expect(rememberedLocale(storage)).toBe("ja");
    expect(chooseLocale(["de-DE"], rememberedLocale(storage))).toBe("ja");
  });

  test("a value that is not a locale is ignored", () => {
    const storage = memory();
    storage.setItem(LOCALE_KEY, "xx");
    expect(rememberedLocale(storage)).toBeNull();
    expect(chooseLocale(["de-DE"], rememberedLocale(storage))).toBe("de");
  });

  test("without storage, or with storage that throws, nothing fails", () => {
    expect(rememberedLocale(null)).toBeNull();
    expect(rememberedLocale(broken)).toBeNull();
    expect(() => rememberLocale(broken, "fr")).not.toThrow();
    expect(() => rememberLocale(null, "fr")).not.toThrow();
    expect(chooseLocale(["pt-PT", "en"], rememberedLocale(broken))).toBe("pt-BR");
  });
});
