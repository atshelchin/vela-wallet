/**
 * The brief's template tables, one per served locale (`words.<key>.ts`, each the locale writer's
 * own file), gathered here. Every locale's table has the English table's shape: a template the
 * English has and a locale lacks is a type error (`satisfies BriefTemplates`), and the gate
 * (src/lib/ui/msg/locale.spec.ts) holds each template to the English one's slots and lints it.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { BRIEF_EN } from './words.en.ts';
import { BRIEF_ZH } from './words.zh.ts';
import { BRIEF_ID } from './words.id.ts';
import { BRIEF_VI } from './words.vi.ts';
import { BRIEF_KO } from './words.ko.ts';
import { BRIEF_JA } from './words.ja.ts';
import { BRIEF_IT } from './words.it.ts';
import { BRIEF_TR } from './words.tr.ts';
import { BRIEF_ES_MX } from './words.es-MX.ts';
import { BRIEF_FR } from './words.fr.ts';
import { BRIEF_DE } from './words.de.ts';
import { BRIEF_PT_BR } from './words.pt-BR.ts';
import { BRIEF_ZH_HK } from './words.zh-HK.ts';
import { BRIEF_RU } from './words.ru.ts';
import { BRIEF_ZH_TW } from './words.zh-TW.ts';

/** A table of the English table's shape: strings where it has strings, numbers where numbers. */
type Shape<T> = T extends string
	? string
	: T extends number
		? number
		: { [K in keyof T]: Shape<T[K]> };

export type BriefTemplates = Shape<typeof BRIEF_EN>;

export const BRIEF_TEMPLATES = {
	en: BRIEF_EN,
	zh: BRIEF_ZH,
	id: BRIEF_ID,
	vi: BRIEF_VI,
	ko: BRIEF_KO,
	ja: BRIEF_JA,
	it: BRIEF_IT,
	tr: BRIEF_TR,
	'es-MX': BRIEF_ES_MX,
	fr: BRIEF_FR,
	de: BRIEF_DE,
	'pt-BR': BRIEF_PT_BR,
	'zh-HK': BRIEF_ZH_HK,
	ru: BRIEF_RU,
	'zh-TW': BRIEF_ZH_TW
} satisfies Record<LangKey, BriefTemplates>;
