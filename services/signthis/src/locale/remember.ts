// The visitor's own choice of language, kept in local storage under one key for the whole origin
// (the site and the signing page share it). Storage may be off or full: then nothing is kept and
// nothing fails, and the choice lasts for the visit.

import { isLocaleCode, type LocaleCode } from "./locales.ts";

export const LOCALE_KEY = "signthis-locale";

/** The parts of Storage used here, so that tests can pass a stand-in. */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** The remembered locale, or null when there is none, it is not a locale, or storage is unavailable. */
export function rememberedLocale(storage: StorageLike | null): LocaleCode | null {
  try {
    const value = storage?.getItem(LOCALE_KEY) ?? null;
    return isLocaleCode(value) ? value : null;
  } catch {
    return null;
  }
}

/** Keeps the choice if it can; never throws. */
export function rememberLocale(storage: StorageLike | null, code: LocaleCode): void {
  try {
    storage?.setItem(LOCALE_KEY, code);
  } catch {
    // Storage is off or full: the choice lasts for this visit.
  }
}
