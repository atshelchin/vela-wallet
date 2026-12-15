// The 15 languages of sub3.dev. English is the source and lives at the root (https://sub3.dev/docs); every other
// language has its own prefix (https://sub3.dev/ja/docs), so that search engines and agents see each language at a
// URL of its own. The hosted pages (/checkout, /login, /connect) and the dashboard keep their URLs and take the
// language from `?lang=` (docs/INTERFACES.md §3): without it they are English, as they always were.
//
// No imports here: vite.config.ts and the param matcher load this file too.

export const LOCALES = [
	'en',
	'zh-CN',
	'zh-TW',
	'zh-HK',
	'ja',
	'ko',
	'vi',
	'id',
	'tr',
	'es-MX',
	'pt-BR',
	'fr',
	'de',
	'ru',
	'it'
] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';

/** Each language as its own speakers name it, for the language menu (never flags: a language is not a country). */
export const NATIVE_NAME: Record<Locale, string> = {
	en: 'English',
	'zh-CN': '简体中文',
	'zh-TW': '繁體中文（台灣）',
	'zh-HK': '繁體中文（香港）',
	ja: '日本語',
	ko: '한국어',
	vi: 'Tiếng Việt',
	id: 'Bahasa Indonesia',
	tr: 'Türkçe',
	'es-MX': 'Español (México)',
	'pt-BR': 'Português (Brasil)',
	fr: 'Français',
	de: 'Deutsch',
	ru: 'Русский',
	it: 'Italiano'
};

/** Open Graph's locale form (language_TERRITORY). */
export const OG_LOCALE: Record<Locale, string> = {
	en: 'en_US',
	'zh-CN': 'zh_CN',
	'zh-TW': 'zh_TW',
	'zh-HK': 'zh_HK',
	ja: 'ja_JP',
	ko: 'ko_KR',
	vi: 'vi_VN',
	id: 'id_ID',
	tr: 'tr_TR',
	'es-MX': 'es_MX',
	'pt-BR': 'pt_BR',
	fr: 'fr_FR',
	de: 'de_DE',
	ru: 'ru_RU',
	it: 'it_IT'
};

/** The URL prefix of a language: '' for English, 'zh-cn', 'ja', 'es-mx', … */
export const segmentOf = (locale: Locale): string => (locale === 'en' ? '' : locale.toLowerCase());

const BY_SEGMENT = new Map<string, Locale>(
	LOCALES.filter((l) => l !== 'en').map((l) => [segmentOf(l), l])
);

/** The language of a URL prefix, or undefined when the segment is not one (the root is English). */
export const localeOfSegment = (segment: string | undefined): Locale | undefined =>
	segment === undefined ? 'en' : BY_SEGMENT.get(segment);

/**
 * The language a `lang` value or a browser language asks for, matched loosely, since integrators pass whatever their
 * page has (`ja-JP`, `zh-Hant`, `pt`, `es-419`): exact match first, then script and region rules for Chinese, then
 * the language alone (`es` → es-MX, `pt` → pt-BR). Undefined when sub3 does not speak it.
 */
export function matchLocale(tag: string | null | undefined): Locale | undefined {
	if (!tag) return undefined;
	const lower = tag.trim().replace(/_/g, '-').toLowerCase();
	if (!/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(lower)) return undefined;
	const exact = LOCALES.find((l) => l.toLowerCase() === lower);
	if (exact) return exact;
	const [language, ...rest] = lower.split('-');
	if (language === 'zh') {
		if (rest.includes('hk') || rest.includes('mo')) return 'zh-HK';
		if (rest.includes('hant') || rest.includes('tw')) return 'zh-TW';
		return 'zh-CN'; // zh, zh-Hans, zh-SG, zh-MY
	}
	if (language === 'in') return 'id'; // the old code for Indonesian, still sent by some Android browsers
	return LOCALES.find((l) => l.split('-')[0].toLowerCase() === language);
}

/** The first of the browser's languages that sub3 speaks. */
export function preferredLocale(languages: readonly string[]): Locale | undefined {
	for (const tag of languages) {
		const locale = matchLocale(tag);
		if (locale) return locale;
	}
	return undefined;
}

/** The prerender entries of a content page: one per language that has a prefix (English is crawled from the root). */
export const localeEntries = () =>
	LOCALES.filter((l) => l !== 'en').map((l) => ({ lang: segmentOf(l) }));
