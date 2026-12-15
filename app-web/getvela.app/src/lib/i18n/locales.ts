/**
 * The locale registry (spec 059, R2 + contracts/routing.md; spec 111 D7/B12).
 *
 * English and Simplified Chinese — the SAME TWO THE CORE SHIPS
 * (`rust/crates/vela-core/src/i18n/resolve.rs`, `SUPPORTED`). `locales.test.ts`
 * reads that file off disk and fails if this one drifts, and checks that every
 * tag the core lists as `REMOVED` still lands somewhere through the redirects
 * below.
 *
 * Where this file deliberately differs from the wallet's: the wallet negotiates
 * `Accept-Language` at `/` and 307s. This site does not (R3) — English lives at
 * the unprefixed root so crawlers and shared links always get what the URL says.
 * The negotiation below is used only by the client-side offer banner.
 */

export const SUPPORTED_LOCALES = ['en', 'zh'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** English is the source language and the only one without a URL segment. */
export const DEFAULT_LOCALE: Locale = 'en';

/** The tags that appear as a path prefix. `en` never does (FR-008). */
export const PREFIXED_LOCALES: readonly Locale[] = SUPPORTED_LOCALES.filter(
	(l) => l !== DEFAULT_LOCALE
);

/**
 * The thirteen locales the site served until spec 111 D7. Their URLs are out in
 * the world (shared links, search results, bookmarks), so each one still
 * answers — with a permanent redirect to the language it resolves to (B12),
 * never a 404. Mirrors the core's `REMOVED`; `locales.test.ts` pins the pair.
 */
export const REMOVED_LOCALES = [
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

export interface LocaleInfo {
	/** Canonical tag — also the URL segment, for everything but `en`. */
	tag: Locale;
	/** The language's name IN that language. Never translated (FR-012). */
	endonym: string;
	/** `og:locale` value (FR-023). */
	ogLocale: string;
	/** Writing direction. Both are `ltr`. */
	dir: 'ltr' | 'rtl';
}

export const LOCALES: Record<Locale, LocaleInfo> = {
	en: { tag: 'en', endonym: 'English', ogLocale: 'en_US', dir: 'ltr' },
	zh: { tag: 'zh', endonym: '简体中文', ogLocale: 'zh_CN', dir: 'ltr' }
};

const BY_LOWER = new Map<string, Locale>(SUPPORTED_LOCALES.map((l) => [l.toLowerCase(), l]));

/** True for a canonical tag in any casing. */
export function isLocale(value: string): value is Locale {
	return BY_LOWER.has(value.toLowerCase());
}

/** A canonical tag in canonical casing, or undefined. Exact tags only — no aliases. */
export function toLocale(value: string | undefined | null): Locale | undefined {
	if (!value) return undefined;
	return BY_LOWER.get(value.toLowerCase());
}

/**
 * Chinese, by its primary subtag: `zh`, its ISO 639-2 spellings, and the two
 * Chinese languages a platform reports by their own code — the core's
 * `is_chinese` (B12).
 */
const CHINESE = new Set(['zh', 'zho', 'chi', 'cmn', 'yue']);

/**
 * The primary languages of the removed locales (and `in`, Android's legacy
 * Indonesian). A path segment in one of these is an old locale URL, so it
 * redirects to English; any other unknown segment is left to the router.
 */
const RETIRED_LANGUAGES = new Set([
	...REMOVED_LOCALES.map((tag) => tag.split('-')[0].toLowerCase()),
	'in'
]);

/** A BCP-47-shaped tag: `ja`, `zh-Hant-HK`, `pt-BR`. Not `docs`, not `delete`. */
const TAG_SHAPE = /^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i;

/**
 * The shipped locale ANY language tag resolves to — the core's
 * `resolve_locale` (spec 111 B12): any Chinese tag, Traditional included, is
 * `zh`; everything else is `en`.
 */
export function resolveLocale(tag: string): Locale {
	const primary =
		tag
			.trim()
			.split(/[-_.@]/)[0]
			?.toLowerCase() ?? '';
	return CHINESE.has(primary) ? 'zh' : 'en';
}

/**
 * Where a non-canonical locale segment should redirect to, or undefined when it
 * is already canonical or is not a language tag at all. Covers:
 *   1. wrong case             `/ZH/`     → `zh`
 *   2. any Chinese variant    `/zh-TW/`, `/zh-Hant/`, `/zh-CN/` → `zh`
 *   3. a removed locale       `/ja/`, `/pt-BR/`, `/fr-CA/` → `en` (unprefixed)
 * `en` itself — `/en/…` — is NOT redirected: English has exactly one URL and
 * `/en/` is a 404 (FR-008).
 */
export function resolveAlias(value: string): Locale | undefined {
	if (!TAG_SHAPE.test(value)) return undefined;
	const lower = value.toLowerCase();

	const exact = BY_LOWER.get(lower);
	if (exact) return exact === value || exact === DEFAULT_LOCALE ? undefined : exact;

	const primary = lower.split('-')[0];
	if (CHINESE.has(primary)) return 'zh';
	if (RETIRED_LANGUAGES.has(primary)) return 'en';
	return undefined;
}

interface Candidate {
	tag: string;
	q: number;
	order: number;
}

function parseAcceptLanguage(header: string): Candidate[] {
	return header
		.split(',')
		.map((part, order): Candidate | null => {
			const [rawTag, ...params] = part.trim().split(';');
			const tag = rawTag?.trim();
			if (!tag) return null;
			let q = 1;
			for (const p of params) {
				const m = p.trim().match(/^q=([\d.]+)$/i);
				if (m) q = Number.parseFloat(m[1]);
			}
			return { tag, q: Number.isFinite(q) ? q : 0, order };
		})
		.filter((c): c is Candidate => c !== null && c.q > 0)
		.sort((a, b) => b.q - a.q || a.order - b.order);
}

/** The shipped locale one preferred-language tag asks for, or undefined — the core's `match_system_tag`. */
function matchTag(tag: string): Locale | undefined {
	const primary =
		tag
			.trim()
			.split(/[-_.@]/)[0]
			?.toLowerCase() ?? '';
	if (CHINESE.has(primary)) return 'zh';
	if (primary === 'en') return 'en';
	return undefined;
}

/**
 * The reader's best-matching locale, for the OFFER BANNER ONLY (FR-013) — the
 * core's `system_language`: the first preferred language a shipped locale
 * serves, else English. Nothing on this site redirects on the strength of this
 * value — R3. Accepts an `Accept-Language` header string or a
 * `navigator.languages` array.
 */
export function negotiate(input: string | readonly string[] | null | undefined): Locale {
	if (!input) return DEFAULT_LOCALE;

	const tags =
		typeof input === 'string'
			? parseAcceptLanguage(input).map((c) => c.tag)
			: [...input].filter(Boolean);

	for (const tag of tags) {
		if (tag === '*') return DEFAULT_LOCALE;
		const match = matchTag(tag);
		if (match) return match;
	}
	return DEFAULT_LOCALE;
}

/** URL segment for a locale — empty for English, which has no prefix. */
export function localeSegment(locale: Locale): string {
	return locale === DEFAULT_LOCALE ? '' : locale;
}

/**
 * Split a pathname into its locale and the rest. `/zh/docs/faq` → `{ locale:
 * 'zh', path: '/docs/faq' }`; `/docs/faq` → `{ locale: 'en', path: '/docs/faq' }`.
 * A prefix that is not a canonical tag is NOT a locale — `/en/…` included — so
 * the caller sees the unmodified path and the router 404s it (FR-010).
 */
export function splitLocalePath(pathname: string): { locale: Locale; path: string } {
	const [, first = '', ...rest] = pathname.split('/');
	// Canonical case only: `/ZH/` is a redirect, not a page.
	if (
		first &&
		(SUPPORTED_LOCALES as readonly string[]).includes(first) &&
		first !== DEFAULT_LOCALE
	) {
		return { locale: first as Locale, path: '/' + rest.join('/') };
	}
	return { locale: DEFAULT_LOCALE, path: pathname };
}

/**
 * The URL of `path` (an English, unprefixed path) in `locale`.
 * `pathFor('zh', '/docs/faq')` → `/zh/docs/faq`; `pathFor('en', …)` → unchanged.
 */
export function pathFor(locale: Locale, path: string): string {
	const clean = path.startsWith('/') ? path : `/${path}`;
	if (locale === DEFAULT_LOCALE) return clean;
	return clean === '/' ? `/${locale}` : `/${locale}${clean}`;
}

/** The same page the reader is on, in another language (FR-012). */
export function switchTo(locale: Locale, currentPathname: string): string {
	return pathFor(locale, splitLocalePath(currentPathname).path);
}
