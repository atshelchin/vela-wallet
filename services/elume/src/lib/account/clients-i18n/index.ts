/** The account page's client rows, in the interface language (docs/locales.md: one file per locale). */
import type { LangKey } from '#lib/locale/registry.ts';
import { clientsEn, type ClientsStrings } from './en.ts';
import { clientsZh } from './zh.ts';
import { clientsZhTw } from './zh-TW.ts';
import { clientsZhHk } from './zh-HK.ts';
import { clientsJa } from './ja.ts';
import { clientsKo } from './ko.ts';
import { clientsVi } from './vi.ts';
import { clientsId } from './id.ts';
import { clientsTr } from './tr.ts';
import { clientsEsMx } from './es-MX.ts';
import { clientsPtBr } from './pt-BR.ts';
import { clientsFr } from './fr.ts';
import { clientsDe } from './de.ts';
import { clientsRu } from './ru.ts';
import { clientsIt } from './it.ts';

/** Every served locale's table (a missing one is a type error). */
export const CLIENTS: Record<LangKey, ClientsStrings> = {
	en: clientsEn,
	zh: clientsZh,
	'zh-TW': clientsZhTw,
	'zh-HK': clientsZhHk,
	ja: clientsJa,
	ko: clientsKo,
	vi: clientsVi,
	id: clientsId,
	tr: clientsTr,
	'es-MX': clientsEsMx,
	'pt-BR': clientsPtBr,
	fr: clientsFr,
	de: clientsDe,
	ru: clientsRu,
	it: clientsIt
};

export const clientsOf = (code: LangKey): ClientsStrings => CLIENTS[code];

export type { ClientsStrings };
