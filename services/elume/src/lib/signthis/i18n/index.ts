/** The SignThis panel's words for the interface language (docs/locales.md: one file per locale). */
import type { LangKey } from '#lib/locale/registry.ts';
import { signthisEn, type SignThisStrings } from './en.ts';
import { signthisZh } from './zh.ts';
import { signthisZhTw } from './zh-TW.ts';
import { signthisZhHk } from './zh-HK.ts';
import { signthisJa } from './ja.ts';
import { signthisKo } from './ko.ts';
import { signthisVi } from './vi.ts';
import { signthisId } from './id.ts';
import { signthisTr } from './tr.ts';
import { signthisEsMx } from './es-MX.ts';
import { signthisPtBr } from './pt-BR.ts';
import { signthisFr } from './fr.ts';
import { signthisDe } from './de.ts';
import { signthisRu } from './ru.ts';
import { signthisIt } from './it.ts';

/** Every served locale's table (a missing one is a type error). */
export const SIGNTHIS: Record<LangKey, SignThisStrings> = {
	en: signthisEn,
	zh: signthisZh,
	'zh-TW': signthisZhTw,
	'zh-HK': signthisZhHk,
	ja: signthisJa,
	ko: signthisKo,
	vi: signthisVi,
	id: signthisId,
	tr: signthisTr,
	'es-MX': signthisEsMx,
	'pt-BR': signthisPtBr,
	fr: signthisFr,
	de: signthisDe,
	ru: signthisRu,
	it: signthisIt
};

export const signthisOf = (code: LangKey): SignThisStrings => SIGNTHIS[code];

export type { SignThisStrings };
