/**
 * The locale registry: the one place a language of the site is described. Everything else (the
 * URL prefixes, `<html lang>`, hreflang, the language menu, negotiation, the formatting module,
 * the font and line-breaking rules in app.css, the sitemap) reads it from here.
 *
 * Status, per locale:
 * - `live`: served, in the menu, indexed, in hreflang and the sitemap, offered by the banner.
 * - `preview`: served only when its URL is asked for; not in the menu, `noindex`, not in hreflang,
 *   never offered.
 * - `planned`: not served: its URL redirects (temporarily) to the English page; never offered.
 *
 * Adding a locale: add its row here, then its strings. Every string table is typed
 * `Record<LangKey, …>` (`LangKey` = the keys of the served locales), so making a row `live` or
 * `preview` is a type error until each table has its entry; the formatting module needs nothing
 * (it is table-driven from this row and `Intl`).
 *
 * No module here imports a message file: the universal `reroute` hook and the server's redirect
 * code read this without loading any strings.
 */

/** How a locale's own names and text are written (ISO 15924). */
export type Script = 'Latn' | 'Hans' | 'Hant' | 'Jpan' | 'Kore' | 'Cyrl';

/**
 * Which regional CJK glyph set the page asks the system fonts for (app.css): the same code point
 * is drawn differently in mainland, Taiwan, Hong Kong, Japanese and Korean fonts.
 */
export type GlyphVariant = 'sc' | 'tc' | 'hk' | 'jp' | 'kr';

export type Status = 'live' | 'preview' | 'planned';

export interface LocaleRow {
	/** The locale's code (BCP 47, as the decisions name it). */
	code: string;
	/**
	 * The key its strings are stored under in the string tables. The same as `code`, except
	 * Simplified Chinese, whose tables predate the registry and are keyed `zh` (renamed when the
	 * tables move to the new message format).
	 */
	key: string;
	/** The URL path prefix, without slashes; '' for English, which is at the root. */
	prefix: string;
	/** The language's own name, as the language menu shows it (never a browser-generated name). */
	name: string;
	script: Script;
	dir: 'ltr' | 'rtl';
	/** `<html lang>`: the full tag, script and region where they matter. */
	htmlLang: string;
	/** The tag given to `Intl` (numbers, dates, lists, plurals). */
	intl: string;
	/**
	 * hreflang values (Google accepts a language with an optional region or script, never both:
	 * so `zh-TW`, not `zh-Hant-TW`). The first one is the page's own.
	 */
	hreflang: readonly string[];
	/** Open Graph `og:locale`. */
	ogLocale: string;
	/** The CJK glyph set its system font stack asks for (see `FONT_STACKS`). */
	glyphs: GlyphVariant;
	/**
	 * Line breaking: `keep-all` keeps a Korean word whole; `auto-phrase` breaks Japanese between
	 * phrases (bunsetsu), never inside a word; `strict` applies CJK kinsoku rules.
	 */
	breaking: {
		wordBreak: 'normal' | 'keep-all' | 'auto-phrase';
		lineBreak: 'auto' | 'strict';
		hyphens: boolean;
	};
	/**
	 * Number conventions, as `Intl` gives them for `intl` (formatting.spec.ts holds `Intl` to these,
	 * so an ICU change shows up as a test failure): the decimal mark and the group separator.
	 */
	numbers: { decimal: '.' | ','; group: ',' | '.' | '\u00a0' | '\u202f' };
	/**
	 * Dates: the month as a word (`short`, `long`) in `Intl`'s own order; `numeric`, the month as a
	 * number in `Intl`'s own order (Korean: 「2026. 11. 22. 22:05」, the National Institute of Korean
	 * Language's form); or `dmy`: an explicit day/month/year pattern (Vietnamese: `Intl` puts the
	 * time first).
	 */
	dates: { month: 'short' | 'long' | 'numeric' | 'dmy' };
	/** Quotation marks: primary open/close, nested open/close. */
	quotes: readonly [string, string, string, string];
	/** Between a label and its value. */
	colon: string;
	/** A parenthetical: full-width brackets with no space, or a space and ASCII brackets. */
	aside: 'fullwidth' | 'spaced';
	/** A space between Han characters and Latin letters or digits (zh house style). */
	cjkSpacing: boolean;
	/** Regions besides its own that the locale stands for in negotiation (zh-HK: Macau, `MO`). */
	regions?: readonly string[];
	/**
	 * The space the locale puts before a mark in running text (French: U+00A0 before the colon,
	 * U+202F before `; ! ?`). The typography pass (locale/text/typeset.ts) inserts it; templates never
	 * write it by hand. Empty: no space before any mark.
	 */
	spaceBefore: Readonly<Partial<Record<':' | ';' | '!' | '?', string>>>;
	/**
	 * Where a word of running text begins and ends, for finding a term in it (the glossary):
	 * `both` a word is delimited on each side (spaces, punctuation); `start` only at its start (a
	 * Korean noun takes its particle right after it: "토큰을"); `none` words are not delimited
	 * (Chinese, Japanese).
	 */
	wordBoundaries: 'both' | 'start' | 'none';
	/**
	 * Whether the AI sentence is written in this locale (its tables in `src/lib/explain` exist and
	 * its evaluation passed). A served locale without it shows no AI block: never another
	 * language's sentence.
	 */
	explains: boolean;
	/**
	 * The AI path's tables are written for this locale (every `Record<ExplainKey, …>` has it), but
	 * its sentence is not shown yet (`explains: false`): measured and recorded by the scripts,
	 * refused by the API, no AI block. The step before `explains: true` (docs/locales.md §7).
	 */
	aiTables?: true;
	status: Status;
}

/**
 * The system font stack for each glyph set (no web fonts). The Latin part comes first: system UI
 * fonts lack CJK, so each CJK character falls through to the first family that has it, and that
 * family decides the glyph's regional shape. app.css carries these stacks (app-css.spec.ts holds
 * it to this table).
 */
export const FONT_STACKS: Record<GlyphVariant, readonly string[]> = {
	sc: ["'PingFang SC'", "'Hiragino Sans GB'", "'Microsoft YaHei'", "'Noto Sans SC'"],
	tc: ["'PingFang TC'", "'Microsoft JhengHei'", "'Noto Sans TC'"],
	hk: ["'PingFang HK'", "'Microsoft JhengHei'", "'Noto Sans HK'", "'PingFang TC'"],
	jp: [
		"'Hiragino Sans'",
		"'Hiragino Kaku Gothic ProN'",
		"'Yu Gothic UI'",
		"'Yu Gothic'",
		'Meiryo',
		"'Noto Sans JP'"
	],
	kr: ["'Apple SD Gothic Neo'", "'Malgun Gothic'", "'Noto Sans KR'"]
};

const LATIN_QUOTES = ['“', '”', '‘', '’'] as const;
const CJK_QUOTES = ['「', '」', '『', '』'] as const;
const NONE = {} as const;
const PROSE = { wordBreak: 'normal', lineBreak: 'auto', hyphens: false } as const;
const HYPHENATED = { wordBreak: 'normal', lineBreak: 'auto', hyphens: true } as const;
const CJK_LINES = { wordBreak: 'normal', lineBreak: 'strict', hyphens: false } as const;
/** app.css `:root:lang(ja)`: a line breaks between phrases, never inside a word ("呼び|出し"). */
const JA_LINES = { wordBreak: 'auto-phrase', lineBreak: 'strict', hyphens: false } as const;

export const REGISTRY = {
	en: {
		code: 'en',
		key: 'en',
		prefix: '',
		name: 'English',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'en',
		intl: 'en',
		hreflang: ['en'],
		ogLocale: 'en_US',
		glyphs: 'sc',
		breaking: PROSE,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: true,
		status: 'live'
	},
	'zh-CN': {
		code: 'zh-CN',
		key: 'zh',
		prefix: 'zh-hans',
		name: '简体中文',
		script: 'Hans',
		dir: 'ltr',
		htmlLang: 'zh-Hans-CN',
		intl: 'zh-CN',
		// Script, not region: the Simplified page is for Simplified readers anywhere (Singapore,
		// Malaysia). No bare `zh`: that would claim Traditional readers too.
		hreflang: ['zh-Hans'],
		ogLocale: 'zh_CN',
		glyphs: 'sc',
		breaking: CJK_LINES,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'long' },
		quotes: LATIN_QUOTES,
		colon: '：',
		aside: 'fullwidth',
		cjkSpacing: true,
		spaceBefore: NONE,
		wordBoundaries: 'none',
		explains: true,
		status: 'live'
	},
	'zh-TW': {
		code: 'zh-TW',
		key: 'zh-TW',
		prefix: 'zh-tw',
		name: '繁體中文（台灣）',
		script: 'Hant',
		dir: 'ltr',
		htmlLang: 'zh-Hant-TW',
		intl: 'zh-TW',
		hreflang: ['zh-TW'],
		ogLocale: 'zh_TW',
		glyphs: 'tc',
		breaking: CJK_LINES,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'long' },
		quotes: CJK_QUOTES,
		colon: '：',
		aside: 'fullwidth',
		cjkSpacing: true,
		spaceBefore: NONE,
		wordBoundaries: 'none',
		explains: false,
		aiTables: true,
		status: 'preview'
	},
	'zh-HK': {
		code: 'zh-HK',
		key: 'zh-HK',
		prefix: 'zh-hk',
		name: '繁體中文（香港）',
		script: 'Hant',
		dir: 'ltr',
		htmlLang: 'zh-Hant-HK',
		intl: 'zh-HK',
		hreflang: ['zh-HK'],
		ogLocale: 'zh_HK',
		glyphs: 'hk',
		breaking: CJK_LINES,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'long' },
		quotes: CJK_QUOTES,
		colon: '：',
		aside: 'fullwidth',
		cjkSpacing: true,
		spaceBefore: NONE,
		wordBoundaries: 'none',
		regions: ['MO'],
		explains: false,
		status: 'preview'
	},
	ja: {
		code: 'ja',
		key: 'ja',
		prefix: 'ja',
		name: '日本語',
		script: 'Jpan',
		dir: 'ltr',
		htmlLang: 'ja',
		intl: 'ja',
		hreflang: ['ja'],
		ogLocale: 'ja_JP',
		glyphs: 'jp',
		breaking: JA_LINES,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'long' },
		quotes: CJK_QUOTES,
		colon: '：',
		aside: 'fullwidth',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'none',
		explains: false,
		status: 'preview'
	},
	ko: {
		code: 'ko',
		key: 'ko',
		prefix: 'ko',
		name: '한국어',
		script: 'Kore',
		dir: 'ltr',
		htmlLang: 'ko',
		intl: 'ko',
		hreflang: ['ko'],
		ogLocale: 'ko_KR',
		glyphs: 'kr',
		breaking: { wordBreak: 'keep-all', lineBreak: 'auto', hyphens: false },
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'numeric' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		// Korean separates words with spaces already; a space before a particle is an error.
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'start',
		explains: false,
		status: 'preview'
	},
	vi: {
		code: 'vi',
		key: 'vi',
		prefix: 'vi',
		name: 'Tiếng Việt',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'vi',
		intl: 'vi',
		hreflang: ['vi'],
		ogLocale: 'vi_VN',
		glyphs: 'sc',
		breaking: PROSE,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'dmy' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	id: {
		code: 'id',
		key: 'id',
		prefix: 'id',
		name: 'Bahasa Indonesia',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'id',
		intl: 'id',
		hreflang: ['id'],
		ogLocale: 'id_ID',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	tr: {
		code: 'tr',
		key: 'tr',
		prefix: 'tr',
		name: 'Türkçe',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'tr',
		intl: 'tr',
		hreflang: ['tr'],
		ogLocale: 'tr_TR',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	'es-MX': {
		code: 'es-MX',
		key: 'es-MX',
		prefix: 'es-mx',
		name: 'Español (México)',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'es-MX',
		intl: 'es-MX',
		hreflang: ['es-MX', 'es'],
		ogLocale: 'es_MX',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: '.', group: ',' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	'pt-BR': {
		code: 'pt-BR',
		key: 'pt-BR',
		prefix: 'pt-br',
		name: 'Português (Brasil)',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'pt-BR',
		intl: 'pt-BR',
		hreflang: ['pt-BR', 'pt'],
		ogLocale: 'pt_BR',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	fr: {
		code: 'fr',
		key: 'fr',
		prefix: 'fr',
		name: 'Français',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'fr',
		intl: 'fr',
		hreflang: ['fr'],
		ogLocale: 'fr_FR',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '\u202f' },
		dates: { month: 'short' },
		quotes: ['«\u202f', '\u202f»', '“', '”'],
		colon: '\u00a0: ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: { ':': '\u00a0', ';': '\u202f', '!': '\u202f', '?': '\u202f' },
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	de: {
		code: 'de',
		key: 'de',
		prefix: 'de',
		name: 'Deutsch',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'de',
		intl: 'de',
		hreflang: ['de'],
		ogLocale: 'de_DE',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'short' },
		quotes: ['„', '“', '‚', '‘'],
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	ru: {
		code: 'ru',
		key: 'ru',
		prefix: 'ru',
		name: 'Русский',
		script: 'Cyrl',
		dir: 'ltr',
		htmlLang: 'ru',
		intl: 'ru',
		hreflang: ['ru'],
		ogLocale: 'ru_RU',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '\u00a0' },
		dates: { month: 'short' },
		quotes: ['«', '»', '„', '“'],
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	},
	it: {
		code: 'it',
		key: 'it',
		prefix: 'it',
		name: 'Italiano',
		script: 'Latn',
		dir: 'ltr',
		htmlLang: 'it',
		intl: 'it',
		hreflang: ['it'],
		ogLocale: 'it_IT',
		glyphs: 'sc',
		breaking: HYPHENATED,
		numbers: { decimal: ',', group: '.' },
		dates: { month: 'short' },
		quotes: LATIN_QUOTES,
		colon: ': ',
		aside: 'spaced',
		cjkSpacing: false,
		spaceBefore: NONE,
		wordBoundaries: 'both',
		explains: false,
		status: 'preview'
	}
} as const satisfies Record<string, LocaleRow>;

type Registry = typeof REGISTRY;

/** Every locale the registry knows, whatever its status. */
export type LocaleCode = keyof Registry;
/** The locales with a given status. */
export type LocaleWith<S extends Status> = {
	[C in LocaleCode]: Registry[C]['status'] extends S ? C : never;
}[LocaleCode];
/** Served, listed, indexed. */
export type LiveLocale = LocaleWith<'live'>;
/** Served when asked for by URL: `live` and `preview`. These need every string. */
export type ServedLocale = LocaleWith<'live' | 'preview'>;
/**
 * The key a served locale's strings are stored under (today `en` and `zh`). A string table is
 * `Record<LangKey, …>`, so every served locale must be in it.
 */
export type LangKey = Registry[ServedLocale]['key'];

export const DEFAULT_LOCALE = 'en' satisfies LiveLocale;

/** Every code, in the registry's order (the menu's order). */
export const LOCALE_CODES = Object.keys(REGISTRY) as LocaleCode[];

export const rowOf = (code: LocaleCode): LocaleRow => REGISTRY[code];

export const isLocaleCode = (code: string): code is LocaleCode =>
	Object.prototype.hasOwnProperty.call(REGISTRY, code);

const withStatus = (...s: Status[]) => LOCALE_CODES.filter((c) => s.includes(REGISTRY[c].status));

/** Live locales, menu order. */
export const LIVE_LOCALES = withStatus('live') as LiveLocale[];
/** Served locales (live and preview). */
export const SERVED_LOCALES = withStatus('live', 'preview') as ServedLocale[];

export const isLive = (code: LocaleCode): code is LiveLocale => REGISTRY[code].status === 'live';
export const isServed = (code: LocaleCode): code is ServedLocale =>
	rowOf(code).status !== 'planned';

/** The served locale whose strings are stored under `key`; undefined for any other key. */
export function localeOfKey(key: string): ServedLocale | undefined {
	return SERVED_LOCALES.find((c) => REGISTRY[c].key === key);
}

/** The key a served locale's strings are stored under. */
export const keyOf = (code: ServedLocale): LangKey => REGISTRY[code].key as LangKey;

/** The row of the served locale whose strings are stored under `key`. */
export const rowOfKey = (key: LangKey): LocaleRow => REGISTRY[localeOfKey(key) ?? DEFAULT_LOCALE];

/** The `Intl` tag of the served locale whose strings are stored under `key` ("zh" → "zh-CN"). */
export const intlOfKey = (key: LangKey): string => rowOfKey(key).intl;

/** The keys of every served locale's strings, in the registry's order. */
export const LANG_KEYS: readonly LangKey[] = SERVED_LOCALES.map(keyOf);

/** The served locales the AI path has tables for: those it explains in, and those written before shown (`aiTables`). */
export type ExplainLocale = {
	[C in ServedLocale]: Registry[C]['explains'] extends true
		? C
		: Registry[C] extends { aiTables: true }
			? C
			: never;
}[ServedLocale];
/**
 * The keys of the locales the AI path has tables for (today `en`, `zh`, and `zh-TW` written but
 * not shown): every table of the AI path is `Record<ExplainKey, …>`. Which are shown (the AI
 * block, the API) is `EXPLAIN_KEYS` / `explains`; a served locale outside it has no AI block.
 */
export type ExplainKey = Registry[ExplainLocale]['key'];
/** The keys of the locales the AI sentence is shown in (registry `explains: true`): today en, zh. */
export const EXPLAIN_KEYS: readonly ExplainKey[] = SERVED_LOCALES.filter(
	(c) => REGISTRY[c].explains
).map((c) => REGISTRY[c].key as ExplainKey);
/** The keys whose AI tables are written, shown or not (the scripts measure and record these). */
export const AI_TABLE_KEYS: readonly ExplainKey[] = SERVED_LOCALES.filter(
	(c) => REGISTRY[c].explains || ('aiTables' in REGISTRY[c] && REGISTRY[c].aiTables === true)
).map((c) => REGISTRY[c].key as ExplainKey);
export const explains = (key: string): key is ExplainKey =>
	(EXPLAIN_KEYS as readonly string[]).includes(key);

/**
 * The language the core writes its own sentences and titles in. A page in it shows the core's
 * words as they are; any other page words them from its own tables, or marks them as the core's.
 * The one place a locale is compared with English.
 */
export const CORE_LANGUAGE = 'en' satisfies LangKey;

/** Is a page in `key` in the core's own language? */
export const readsCoreLanguage = (key: string): boolean => key === CORE_LANGUAGE;

/**
 * A string as a served locale's strings key, or an error: a locale without strings is never
 * shown another locale's (no fallback).
 */
export function langKeyOf(code: string): LangKey {
	if (!localeOfKey(code)) throw new Error(`no strings for the locale ${code}`);
	return code as LangKey;
}
