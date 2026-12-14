/** Simple mode's words for the interface language. */
import { simpleEn } from './en.ts';
import { simpleZh } from './zh.ts';
import { simpleId } from './id.ts';
import { simpleVi } from './vi.ts';
import { simpleKo } from './ko.ts';
import { simpleJa } from './ja.ts';
import { simpleIt } from './it.ts';
import { simpleTr } from './tr.ts';
import { simpleEsMx } from './es-MX.ts';
import { simpleFr } from './fr.ts';
import { simpleDe } from './de.ts';
import { simplePtBr } from './pt-BR.ts';
import { simpleZhHk } from './zh-HK.ts';
import { simpleRu } from './ru.ts';
import { simpleZhTw } from './zh-TW.ts';
import type { SimpleMessages } from './types.ts';
import type { LangKey } from '#lib/locale/registry.ts';

/** Every served locale's table (a missing one is a type error). */
export const SIMPLE: Record<string, SimpleMessages> = {
	en: simpleEn,
	zh: simpleZh,
	id: simpleId,
	vi: simpleVi,
	ko: simpleKo,
	ja: simpleJa,
	it: simpleIt,
	tr: simpleTr,
	'es-MX': simpleEsMx,
	fr: simpleFr,
	de: simpleDe,
	'pt-BR': simplePtBr,
	'zh-HK': simpleZhHk,
	ru: simpleRu,
	'zh-TW': simpleZhTw
} satisfies Record<LangKey, SimpleMessages>;

export const simpleOf = (code: string): SimpleMessages => SIMPLE[code] ?? simpleEn;

export type { SimpleMessages } from './types.ts';
