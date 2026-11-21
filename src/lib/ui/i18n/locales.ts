/**
 * The languages of the interface. Adding one: write its message file (it
 * must satisfy `Messages` from en.ts) and add it here. See README.md.
 */
import { en, type Messages } from './en.ts';
import { zh } from './zh.ts';

export interface Locale {
	/** What `?lang=` and the switch use. */
	code: string;
	/** The language's own name, as the switch shows it. */
	name: string;
	dir: 'ltr' | 'rtl';
	/** BCP 47 tag for `Intl` and `<html lang>`. */
	intl: string;
	messages: Messages;
}

export const LOCALES = [
	{ code: 'en', name: 'English', dir: 'ltr', intl: 'en', messages: en },
	{ code: 'zh', name: '中文', dir: 'ltr', intl: 'zh-CN', messages: zh }
] as const satisfies readonly Locale[];

export type LocaleCode = (typeof LOCALES)[number]['code'];
export const DEFAULT_LOCALE: LocaleCode = 'en';

export const localeOf = (code: string | null | undefined): Locale | undefined =>
	LOCALES.find((l) => l.code === code);

/** The best locale for a list of BCP 47 tags (`navigator.languages`). */
export function negotiate(tags: readonly string[]): LocaleCode {
	for (const tag of tags) {
		const base = tag.toLowerCase().split('-')[0];
		const hit = LOCALES.find((l) => l.code === base);
		if (hit) return hit.code;
	}
	return DEFAULT_LOCALE;
}
