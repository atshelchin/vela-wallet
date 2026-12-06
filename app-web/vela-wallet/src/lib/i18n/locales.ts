/**
 * Locale registry + language negotiation (spec 006, contracts/i18n-ssr.md;
 * spec 111 D7/B12).
 *
 * Vela ships English and Simplified Chinese only. The rule is the core's
 * (`vela_core::i18n::resolve_locale` / `system_language`, exported to the web
 * as `i18nResolveLocale` / `i18nSystemLanguage`): any Chinese tag —
 * Simplified or Traditional, any region, POSIX or BCP-47 — is `zh`; any
 * English tag is `en`; nothing else ships, so a single tag falls back to `en`
 * and a list takes its first entry that ships.
 *
 * Why a copy here at all: this module runs where the wasm cannot — the
 * Worker's `/`, `/pay`, `/dapp` redirects and `hooks.server.ts` (wasm-free by
 * design, see `engine.server.ts`), the inline script in `app.html` and the
 * extension's doorway pages, all before any module could load the core.
 * Wherever the core IS up (Settings, the agent), callers ask the core
 * (`i18nSystemLanguage` in `#lib/core/kernels.ts`). `locales.test.ts` runs
 * this copy against the core's own functions over a corpus of tags, so the
 * two cannot drift.
 */

export const SUPPORTED_LOCALES = ['en', 'zh'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const FALLBACK_LOCALE: Locale = 'en';

/**
 * The locales Vela shipped until spec 111 D7 and no longer does — the core's
 * `i18n::REMOVED`. Their old URLs (`/ja/wallet`, `/zh-TW/settings`) are
 * redirected to the locale they resolve to (`removedLocaleTarget`), never a
 * 404: people have them bookmarked and linked.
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

const BY_LOWER = new Map<string, Locale>(SUPPORTED_LOCALES.map((l) => [l.toLowerCase(), l]));
const REMOVED_LOWER = new Set<string>(REMOVED_LOCALES.map((l) => l.toLowerCase()));

export function isLocale(value: string): value is Locale {
	return BY_LOWER.get(value.toLowerCase()) !== undefined;
}

/** Canonical-case form of a supported tag, else undefined. */
export function toLocale(value: string): Locale | undefined {
	return BY_LOWER.get(value.toLowerCase());
}

/**
 * The locale a page's PATH names — its first segment, on the site (`/zh/wallet`)
 * and in the packaged extension (`/zh/wallet.html`, `/zh.html`) alike.
 *
 * A layout above `[locale]` cannot ask `page.params` for it: a page the
 * extension loads fresh has no route params until its first client navigation
 * (measured, Chrome for Testing 151: `page.params` is `{}` and `page.route.id`
 * null on `/zh/wallet.html`), so `page.params.locale ?? 'en'` read English
 * (issue 317).
 */
export function localeOfPath(pathname: string): Locale | undefined {
	const first = pathname.split('/')[1] ?? '';
	return toLocale(first.replace(/\.html$/, ''));
}

/**
 * The primary language subtag of a BCP-47 (`zh-Hant-HK`) or POSIX
 * (`zh_TW.UTF-8`, `en_US@euro`) tag, lower-cased — the core's
 * `primary_language`.
 */
function primaryLanguage(tag: string): string | undefined {
	const cleaned = tag.trim().split(/[.@]/)[0] ?? '';
	return cleaned
		.split(/[-_]/)
		.find((part) => part !== '')
		?.toLowerCase();
}

/** The core's `match_system_tag`: the shipped locale ONE tag asks for, if any. */
function matchTag(tag: string): Locale | undefined {
	const language = primaryLanguage(tag);
	if (language === undefined) return undefined;
	// zh and its ISO 639-2 spellings, Mandarin and Cantonese (Hong Kong's).
	if (['zh', 'zho', 'chi', 'cmn', 'yue'].includes(language)) return 'zh';
	if (language === 'en') return 'en';
	return undefined;
}

/**
 * Spec 111 B12 — the shipped locale for ANY tag (a stored choice, a removed
 * locale, a `lang=` parameter): Chinese of any kind is `zh`, everything else
 * `en`. The core's `i18nResolveLocale`.
 */
export function resolveLocale(tag: string | null | undefined): Locale {
	return matchTag(tag ?? '') ?? FALLBACK_LOCALE;
}

/**
 * Text direction registry. Both shipped locales are LTR; kept as data (not a
 * constant at call sites) so an RTL locale later only touches this file. The
 * engine remains the authority: `messages.test.ts` asserts `engine.dir()`
 * agrees for every locale.
 */
const RTL_LOCALES = new Set<Locale>();

export function textDirectionOf(locale: Locale): 'ltr' | 'rtl' {
	return RTL_LOCALES.has(locale) ? 'rtl' : 'ltr';
}

/** One parsed Accept-Language candidate. */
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
				if (m) q = Number(m[1]);
			}
			return Number.isFinite(q) && q > 0 ? { tag, q, order } : null;
		})
		.filter((c): c is Candidate => c !== null)
		.sort((a, b) => b.q - a.q || a.order - b.order);
}

/**
 * Deterministic Accept-Language → shipped locale (contracts/i18n-ssr.md): the
 * core's `system_language` over the header's tags in quality order.
 */
export function negotiate(acceptLanguage: string | null | undefined): Locale {
	if (!acceptLanguage) return FALLBACK_LOCALE;
	for (const { tag } of parseAcceptLanguage(acceptLanguage)) {
		if (tag === '*') return FALLBACK_LOCALE;
		const match = matchTag(tag);
		if (match) return match;
	}
	return FALLBACK_LOCALE;
}

/**
 * The browser's own language list (`navigator.languages`, most preferred
 * first) → shipped locale: the core's `system_language`. For the places that
 * run before the core is up; where it is, ask `i18nSystemLanguage`.
 */
export function negotiateLanguages(languages: readonly string[] | null | undefined): Locale {
	for (const tag of languages ?? []) {
		const match = matchTag(tag);
		if (match) return match;
	}
	return FALLBACK_LOCALE;
}

/**
 * Where a locale page must go for a PINNED language (set-12), or `null` to
 * stay. Spec 006 keeps cookies out of the wallet, so `/` — a Worker that
 * cannot read `localStorage` — negotiates Accept-Language alone; the locale
 * page it lands on then reads the pin (`vela.language`, a bare tag or
 * `auto`) before its first paint and, only when the pin resolves to another
 * shipped locale, replaces itself with that locale's page: one hop. A pin of
 * a removed language (stored before spec 111, not yet migrated by the core's
 * `prefsMigrations`) resolves the way the core resolves it (B12).
 *
 * Mirrored inline in `app.html` (it must run before any module loads);
 * `locales.test.ts` runs that copy against this one.
 */
export function pinnedLocaleTarget(
	pathname: string,
	pinned: string | null | undefined
): string | null {
	const wanted = pinned && pinned !== 'auto' ? resolveLocale(pinned) : undefined;
	if (wanted === undefined) return null;
	const parts = pathname.split('/');
	const here = toLocale(parts[1] ?? '');
	if (here === undefined || here === wanted) return null;
	parts[1] = wanted;
	return parts.join('/');
}

/**
 * Spec 111 D7: where an old locale URL goes now (`/ja/wallet` → `/en/wallet`,
 * `/zh-TW/settings/` → `/zh/settings/`, the `.html` of an extension page
 * kept), or `null` when the path's first segment is not a removed locale.
 * Case-insensitive, as the old tags were matched. Used by `hooks.server.ts`
 * to answer a 308.
 */
export function removedLocaleTarget(pathname: string): string | null {
	const parts = pathname.split('/');
	const first = parts[1] ?? '';
	const html = first.endsWith('.html');
	const tag = html ? first.slice(0, -'.html'.length) : first;
	if (!REMOVED_LOWER.has(tag.toLowerCase())) return null;
	parts[1] = resolveLocale(tag) + (html ? '.html' : '');
	return parts.join('/');
}
