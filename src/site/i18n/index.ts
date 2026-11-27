// Every locale's text, by locale code. A locale missing here is a type error; a key missing in a
// locale file fails i18n.test.ts.

import type { LocaleCode } from "../../locale/locales.ts";
import * as de from "./de.ts";
import * as en from "./en.ts";
import * as esMX from "./es-MX.ts";
import * as fr from "./fr.ts";
import * as id from "./id.ts";
import * as it from "./it.ts";
import * as ja from "./ja.ts";
import * as ko from "./ko.ts";
import * as ptBR from "./pt-BR.ts";
import * as ru from "./ru.ts";
import * as tr from "./tr.ts";
import type { Key, Strings } from "./types.ts";
import * as vi from "./vi.ts";
import * as zhCN from "./zh-CN.ts";
import * as zhHK from "./zh-HK.ts";
import * as zhTW from "./zh-TW.ts";

export type { Key, Strings };

export interface LocaleText {
  strings: Strings;
  /** Keys whose text is the same as the English on purpose. */
  sameAsEnglish: readonly string[];
}

export const TEXT: Record<LocaleCode, LocaleText> = {
  en,
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  "zh-HK": zhHK,
  ja,
  ko,
  vi,
  id,
  tr,
  "es-MX": esMX,
  "pt-BR": ptBR,
  fr,
  de,
  ru,
  it,
};

/** The text of a locale. */
export function textOf(code: LocaleCode): Strings {
  return TEXT[code].strings;
}

/** Fills `{name}` slots. A slot without a value is left visible, and i18n.test.ts forbids that. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (whole, name: string) => values[name] ?? whole);
}
