/**
 * The words of an argument read as an amount (`ArgNote::InferredAmount`), per locale
 * (`inferred.<key>.ts`), chosen by `digest.ts` the same way for every locale.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { INFERRED_EN } from './inferred.en.ts';
import { INFERRED_ZH } from './inferred.zh.ts';
import { INFERRED_ID } from './inferred.id.ts';
import { INFERRED_VI } from './inferred.vi.ts';
import { INFERRED_KO } from './inferred.ko.ts';
import { INFERRED_JA } from './inferred.ja.ts';
import { INFERRED_IT } from './inferred.it.ts';
import { INFERRED_TR } from './inferred.tr.ts';
import { INFERRED_ES_MX } from './inferred.es-MX.ts';
import { INFERRED_FR } from './inferred.fr.ts';
import { INFERRED_DE } from './inferred.de.ts';
import { INFERRED_PT_BR } from './inferred.pt-BR.ts';
import { INFERRED_ZH_HK } from './inferred.zh-HK.ts';
import { INFERRED_RU } from './inferred.ru.ts';
import { INFERRED_ZH_TW } from './inferred.zh-TW.ts';
import { typesetEach } from './bind.ts';

export interface InferredText {
	/** An amount in raw units: the token by its address where known, its decimals not determined. */
	raw: string;
	/** Why the argument is read as that amount, by the run's evidence. */
	because: { out: string; in: string; least: string };
}

export const INFERRED = typesetEach({
	en: INFERRED_EN,
	zh: INFERRED_ZH,
	id: INFERRED_ID,
	vi: INFERRED_VI,
	ko: INFERRED_KO,
	ja: INFERRED_JA,
	it: INFERRED_IT,
	tr: INFERRED_TR,
	'es-MX': INFERRED_ES_MX,
	fr: INFERRED_FR,
	de: INFERRED_DE,
	'pt-BR': INFERRED_PT_BR,
	'zh-HK': INFERRED_ZH_HK,
	ru: INFERRED_RU,
	'zh-TW': INFERRED_ZH_TW
} satisfies Record<LangKey, InferredText>);
