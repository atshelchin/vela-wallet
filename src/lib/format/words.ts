/**
 * The shared formatters' words, per locale (`words.<key>.ts`): no interface import, so the
 * server and the AI path use them too.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { FORMAT_EN } from './words.en.ts';
import { FORMAT_ZH } from './words.zh.ts';
import { FORMAT_ID } from './words.id.ts';
import { FORMAT_VI } from './words.vi.ts';
import { FORMAT_KO } from './words.ko.ts';
import { FORMAT_JA } from './words.ja.ts';
import { FORMAT_IT } from './words.it.ts';
import { FORMAT_TR } from './words.tr.ts';
import { FORMAT_ES_MX } from './words.es-MX.ts';
import { FORMAT_FR } from './words.fr.ts';
import { FORMAT_DE } from './words.de.ts';
import { FORMAT_PT_BR } from './words.pt-BR.ts';
import { FORMAT_ZH_HK } from './words.zh-HK.ts';
import { FORMAT_RU } from './words.ru.ts';
import { FORMAT_ZH_TW } from './words.zh-TW.ts';

export interface FormatWords {
	/** An amount's qualifiers, around the amount `{n}` ("about {n}", "约 {n}"). */
	amount: {
		unlimited: string;
		raw: string;
		near: string;
		atLeast: string;
		atMost: string;
		increase: string;
	};
	/** A long integer by its type `{ty}` and its number of digits `{n}`. */
	longInteger: string;
}

export const FORMAT_WORDS = {
	en: FORMAT_EN,
	zh: FORMAT_ZH,
	id: FORMAT_ID,
	vi: FORMAT_VI,
	ko: FORMAT_KO,
	ja: FORMAT_JA,
	it: FORMAT_IT,
	tr: FORMAT_TR,
	'es-MX': FORMAT_ES_MX,
	fr: FORMAT_FR,
	de: FORMAT_DE,
	'pt-BR': FORMAT_PT_BR,
	'zh-HK': FORMAT_ZH_HK,
	ru: FORMAT_RU,
	'zh-TW': FORMAT_ZH_TW
} satisfies Record<LangKey, FormatWords>;
