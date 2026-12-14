/**
 * The interface's served languages, with their messages: the registry's served locales
 * (#lib/locale/registry.ts, the one source for codes, names, tags and status) joined to their
 * message files. Adding one: its registry row, then its message file (it must satisfy `Messages`
 * from en.ts) in `MESSAGES` below: a served locale without one is a type error. See README.md.
 *
 * `code` here is the key the string tables use (`LangKey`: `en`, `zh`), which is what
 * `i18n.code` gives; `tag` is the registry's locale code (`en`, `zh-CN`).
 */
import { negotiate as negotiateTag } from '#lib/locale/negotiate.ts';
import {
	isLive,
	keyOf,
	REGISTRY,
	SERVED_LOCALES,
	type LangKey,
	type ServedLocale
} from '#lib/locale/registry.ts';
import { en, type Messages } from './en.ts';
import { zh } from './zh.ts';
import { id } from './id.ts';
import { vi } from './vi.ts';
import { ko } from './ko.ts';
import { ja } from './ja.ts';
import { IT } from './it.ts';
import { tr } from './tr.ts';
import { esMx } from './es-MX.ts';
import { fr } from './fr.ts';
import { de } from './de.ts';
import { PT_BR } from './pt-BR.ts';
import { ZH_HK } from './zh-HK.ts';
import { ru } from './ru.ts';
import { ZH_TW } from './zh-TW.ts';

const MESSAGES = {
	en,
	zh,
	'zh-TW': ZH_TW,
	ru: ru,
	'zh-HK': ZH_HK,
	'pt-BR': PT_BR,
	ja: ja,
	it: IT,
	tr: tr,
	'es-MX': esMx,
	fr: fr,
	de: de,
	ko: ko,
	vi: vi,
	id: id
} satisfies Record<LangKey, Messages>;

export interface Locale {
	/** The string tables' key (`i18n.code`). */
	code: LangKey;
	/** The registry's locale code. */
	tag: ServedLocale;
	/** The language's own name, as the menu shows it. */
	name: string;
	dir: 'ltr' | 'rtl';
	/** BCP 47 tag for `Intl`. */
	intl: string;
	/** `<html lang>`. */
	htmlLang: string;
	messages: Messages;
}

export const LOCALES: readonly Locale[] = SERVED_LOCALES.map((tag) => {
	const row = REGISTRY[tag];
	return {
		code: keyOf(tag),
		tag,
		name: row.name,
		dir: row.dir,
		intl: row.intl,
		htmlLang: row.htmlLang,
		messages: MESSAGES[keyOf(tag)]
	};
});

export type LocaleCode = LangKey;
export const DEFAULT_LOCALE: LocaleCode = 'en';

export const localeOf = (code: string | null | undefined): Locale | undefined =>
	LOCALES.find((l) => l.code === code);

/** The locale of a registry code (served ones only). */
export const localeOfTag = (tag: string): Locale | undefined => LOCALES.find((l) => l.tag === tag);

/**
 * The live locale for a list of BCP 47 tags (`navigator.languages`), English when the visitor's
 * language is not live. By full tag: `zh-TW` is never Simplified Chinese.
 */
export function negotiate(tags: readonly string[]): LocaleCode {
	const hit = negotiateTag(tags);
	// Only a live locale: a preview one is served when its URL (or `?lang=`) asks for it, never
	// from the visitor's languages.
	return hit && isLive(hit) ? keyOf(hit) : DEFAULT_LOCALE;
}
