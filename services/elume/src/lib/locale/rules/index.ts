/**
 * Every registry locale's gate rules (`types.ts`), each from the locale's own file. All fifteen
 * are here whatever their status, so a writer edits only their locale's file.
 */
import type { LocaleCode } from '../registry.ts';
import type { LocaleRules } from './types.ts';
import { RULES_EN } from './en.ts';
import { RULES_ZH_CN } from './zh-CN.ts';
import { RULES_ZH_TW } from './zh-TW.ts';
import { RULES_ZH_HK } from './zh-HK.ts';
import { RULES_JA } from './ja.ts';
import { RULES_KO } from './ko.ts';
import { RULES_VI } from './vi.ts';
import { RULES_ID } from './id.ts';
import { RULES_TR } from './tr.ts';
import { RULES_ES_MX } from './es-MX.ts';
import { RULES_PT_BR } from './pt-BR.ts';
import { RULES_FR } from './fr.ts';
import { RULES_DE } from './de.ts';
import { RULES_RU } from './ru.ts';
import { RULES_IT } from './it.ts';

export type { LocaleRules } from './types.ts';

export const RULES = {
	en: RULES_EN,
	'zh-CN': RULES_ZH_CN,
	'zh-TW': RULES_ZH_TW,
	'zh-HK': RULES_ZH_HK,
	ja: RULES_JA,
	ko: RULES_KO,
	vi: RULES_VI,
	id: RULES_ID,
	tr: RULES_TR,
	'es-MX': RULES_ES_MX,
	'pt-BR': RULES_PT_BR,
	fr: RULES_FR,
	de: RULES_DE,
	ru: RULES_RU,
	it: RULES_IT
} satisfies Record<LocaleCode, LocaleRules>;
