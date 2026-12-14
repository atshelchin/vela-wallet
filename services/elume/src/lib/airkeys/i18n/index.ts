/** The AirKeys panel's words for the interface language (docs/locales.md: one file per locale). */
import type { LangKey } from '#lib/locale/registry.ts';
import { airkeysEn, type AirKeysStrings } from './en.ts';
import { airkeysZh } from './zh.ts';
import { airkeysZhTw } from './zh-TW.ts';
import { airkeysZhHk } from './zh-HK.ts';
import { airkeysJa } from './ja.ts';
import { airkeysKo } from './ko.ts';
import { airkeysVi } from './vi.ts';
import { airkeysId } from './id.ts';
import { airkeysTr } from './tr.ts';
import { airkeysEsMx } from './es-MX.ts';
import { airkeysPtBr } from './pt-BR.ts';
import { airkeysFr } from './fr.ts';
import { airkeysDe } from './de.ts';
import { airkeysRu } from './ru.ts';
import { airkeysIt } from './it.ts';

/** Every served locale's table (a missing one is a type error). */
export const AIRKEYS: Record<LangKey, AirKeysStrings> = {
	en: airkeysEn,
	zh: airkeysZh,
	'zh-TW': airkeysZhTw,
	'zh-HK': airkeysZhHk,
	ja: airkeysJa,
	ko: airkeysKo,
	vi: airkeysVi,
	id: airkeysId,
	tr: airkeysTr,
	'es-MX': airkeysEsMx,
	'pt-BR': airkeysPtBr,
	fr: airkeysFr,
	de: airkeysDe,
	ru: airkeysRu,
	it: airkeysIt
};

export const airkeysOf = (code: LangKey): AirKeysStrings => AIRKEYS[code];

export type { AirKeysStrings };
