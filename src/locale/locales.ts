// The languages SignThis is written in, and how a visitor's language is chosen among them.
//
// One small module with no DOM and no storage, so that any part of SignThis (the site today, the
// signing page later) can share the list and the detection rule. The list, the names and the rule
// follow Elume's locale registry (elume.dev src/lib/locale/registry.ts and negotiate.ts).

export interface Locale {
  /** BCP 47 code, as the dictionaries are keyed. */
  code: LocaleCode;
  /** The language's own name, as a language menu shows it. */
  name: string;
  /** `<html lang>`: script and region where they matter. */
  htmlLang: string;
  dir: "ltr" | "rtl";
  /** Regions besides its own that the locale stands for (zh-HK: Macau). */
  regions?: readonly string[];
}

export const LOCALE_CODES = ["en", "zh-CN", "zh-TW", "zh-HK", "ja", "ko", "vi", "id", "tr", "es-MX", "pt-BR", "fr", "de", "ru", "it"] as const;

export type LocaleCode = (typeof LOCALE_CODES)[number];

export const DEFAULT_LOCALE: LocaleCode = "en";

export const LOCALES: Record<LocaleCode, Locale> = {
  en: { code: "en", name: "English", htmlLang: "en", dir: "ltr" },
  "zh-CN": { code: "zh-CN", name: "简体中文", htmlLang: "zh-Hans-CN", dir: "ltr" },
  "zh-TW": { code: "zh-TW", name: "繁體中文（台灣）", htmlLang: "zh-Hant-TW", dir: "ltr" },
  "zh-HK": { code: "zh-HK", name: "繁體中文（香港）", htmlLang: "zh-Hant-HK", dir: "ltr", regions: ["MO"] },
  ja: { code: "ja", name: "日本語", htmlLang: "ja", dir: "ltr" },
  ko: { code: "ko", name: "한국어", htmlLang: "ko", dir: "ltr" },
  vi: { code: "vi", name: "Tiếng Việt", htmlLang: "vi", dir: "ltr" },
  id: { code: "id", name: "Bahasa Indonesia", htmlLang: "id", dir: "ltr" },
  tr: { code: "tr", name: "Türkçe", htmlLang: "tr", dir: "ltr" },
  "es-MX": { code: "es-MX", name: "Español (México)", htmlLang: "es-MX", dir: "ltr" },
  "pt-BR": { code: "pt-BR", name: "Português (Brasil)", htmlLang: "pt-BR", dir: "ltr" },
  fr: { code: "fr", name: "Français", htmlLang: "fr", dir: "ltr" },
  de: { code: "de", name: "Deutsch", htmlLang: "de", dir: "ltr" },
  ru: { code: "ru", name: "Русский", htmlLang: "ru", dir: "ltr" },
  it: { code: "it", name: "Italiano", htmlLang: "it", dir: "ltr" },
};

export function isLocaleCode(code: unknown): code is LocaleCode {
  return typeof code === "string" && (LOCALE_CODES as readonly string[]).includes(code);
}

function maximize(tag: string): Intl.Locale | null {
  try {
    // CLDR likely subtags: zh → zh-Hans-CN, zh-HK → zh-Hant-HK, zh-Hant → zh-Hant-TW.
    return new Intl.Locale(tag.trim().replace(/_/g, "-")).maximize();
  } catch {
    return null;
  }
}

/**
 * The locale a BCP 47 tag names, or null. A language with one locale matches on the language
 * alone (en-GB is English, es-AR the Mexican Spanish text, pt-PT the Brazilian one). For Chinese
 * the script decides, then the region, so zh-TW and zh-HK never mean Simplified Chinese.
 */
export function matchTag(tag: string | null | undefined): LocaleCode | null {
  if (!tag) {
    return null;
  }
  const wanted = maximize(tag);
  if (wanted === null) {
    return null;
  }
  const same = LOCALE_CODES.filter((code) => maximize(code)?.language === wanted.language);
  if (same.length <= 1) {
    return same[0] ?? null;
  }
  const script = same.filter((code) => maximize(code)?.script === wanted.script);
  const regionOf = (code: LocaleCode) => [maximize(code)?.region, ...(LOCALES[code].regions ?? [])];
  return script.find((code) => regionOf(code).includes(wanted.region)) ?? script[0] ?? null;
}

/** The first of the visitor's tags (`navigator.languages`, in their order) that names a locale. */
export function negotiate(tags: readonly string[]): LocaleCode | null {
  for (const tag of tags) {
    const hit = matchTag(tag);
    if (hit !== null) {
      return hit;
    }
  }
  return null;
}

/** A remembered choice wins; then the visitor's languages; then English. */
export function chooseLocale(tags: readonly string[], remembered?: string | null): LocaleCode {
  return isLocaleCode(remembered) ? remembered : (negotiate(tags) ?? DEFAULT_LOCALE);
}
