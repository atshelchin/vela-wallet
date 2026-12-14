/**
 * The showcase's words beside the interface's own: same locale keys (`i18n.code`), read as
 * `sc.t`. Every served locale has its table (a missing one is a type error).
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { i18n } from '../index.svelte.ts';
import { showcaseEn, type CaseWords, type ShowcaseMessages } from './en.ts';
import { showcaseZh } from './zh.ts';
import { showcaseVi } from './vi.ts';
import { showcaseKo } from './ko.ts';
import { showcaseJa } from './ja.ts';
import { showcaseIt } from './it.ts';
import { showcaseTr } from './tr.ts';
import { showcaseEsMx } from './es-MX.ts';
import { showcaseFr } from './fr.ts';
import { showcaseDe } from './de.ts';
import { showcaseId } from './id.ts';
import { showcasePtBr } from './pt-BR.ts';
import { showcaseZhHk } from './zh-HK.ts';
import { showcaseRu } from './ru.ts';
import { showcaseZhTw } from './zh-TW.ts';

export const SHOWCASE_LOCALES = {
	en: showcaseEn,
	zh: showcaseZh,
	vi: showcaseVi,
	ko: showcaseKo,
	ja: showcaseJa,
	it: showcaseIt,
	tr: showcaseTr,
	'es-MX': showcaseEsMx,
	fr: showcaseFr,
	de: showcaseDe,
	id: showcaseId,
	'pt-BR': showcasePtBr,
	'zh-HK': showcaseZhHk,
	ru: showcaseRu,
	'zh-TW': showcaseZhTw
} satisfies Record<LangKey, ShowcaseMessages>;

export const sc = {
	get t(): ShowcaseMessages {
		return SHOWCASE_LOCALES[i18n.code];
	}
};

/** A case's words in the current locale (English when the locale lacks it). */
export function wordsOf(id: string): CaseWords {
	return sc.t.items[id] ?? showcaseEn.items[id];
}

export type { CaseWords, ShowcaseMessages };
