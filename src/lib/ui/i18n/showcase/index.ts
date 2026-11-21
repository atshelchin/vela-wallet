/**
 * The showcase's words beside the interface's own: same locale codes, same
 * switch (`i18n.code`, `?lang=`), read as `sc.t`. A locale with no showcase
 * table reads English.
 */
import { i18n } from '../index.svelte.ts';
import { showcaseEn, type CaseWords, type ShowcaseMessages } from './en.ts';
import { showcaseZh } from './zh.ts';

export const SHOWCASE_LOCALES: Record<string, ShowcaseMessages> = {
	en: showcaseEn,
	zh: showcaseZh
};

export const sc = {
	get t(): ShowcaseMessages {
		return SHOWCASE_LOCALES[i18n.code] ?? showcaseEn;
	}
};

/** A case's words in the current locale (English when the locale lacks it). */
export function wordsOf(id: string): CaseWords {
	return sc.t.items[id] ?? showcaseEn.items[id];
}

export type { CaseWords, ShowcaseMessages };
