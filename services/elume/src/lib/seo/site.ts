/**
 * The site's public URLs, for search engines and agents: canonical URLs, hreflang alternates and
 * which pages may be indexed. Canonical, hreflang and the sitemap are built here from the same
 * registry, so they always agree (scheme, host, path).
 *
 * - Canonical: absolute, on https://elume.dev (whatever host served the page: a preview
 *   deployment canonicalises to production), the locale prefix, no trailing slash except the
 *   root, never a query or a fragment, never another locale's URL.
 * - Alternates: the page in every live locale, plus `x-default` = the English page.
 */
import {
	isLive,
	LIVE_LOCALES,
	REGISTRY,
	type LiveLocale,
	type LocaleCode
} from '#lib/locale/registry.ts';
import { localeOfPath, localePath } from '#lib/locale/url.ts';

/** The production origin every canonical URL is on. */
export const SITE = 'https://elume.dev';

/** The absolute URL of a page path in a locale. */
export const absolute = (locale: LocaleCode, path: string): string =>
	`${SITE}${localePath(locale, path)}`;

export interface Alternate {
	hreflang: string;
	href: string;
}

/** The hreflang set of a page path: each live locale (each of its values) and `x-default`. */
export function alternates(path: string): Alternate[] {
	const out: Alternate[] = [];
	for (const l of LIVE_LOCALES) {
		for (const h of REGISTRY[l].hreflang) out.push({ hreflang: h, href: absolute(l, path) });
	}
	out.push({ hreflang: 'x-default', href: absolute('en', path) });
	return out;
}

/**
 * Pages that are never indexed, in any locale, and why each is `noindex` (with the page still
 * crawlable, so the `noindex` is seen) rather than disallowed in robots.txt: a disallowed URL can
 * still be indexed from links, without its content.
 * - /account: a personal page (sign-in, points); /embed: the report for someone else's iframe;
 *   /scan: a camera tool with no content of its own; /demo/*: test scaffolding.
 * - /api/*: machine endpoints (sent `X-Robots-Tag: noindex`; the relay and admin paths are also
 *   disallowed, since fetching them costs and means nothing).
 * A request or a mined transaction is never in the path: it is in the fragment (`/inspect#r=…`),
 * which no server and no crawler sees, so such a link is the bare /inspect page to a crawler.
 */
const NEVER_INDEXED = /^\/(?:account|embed|scan|demo|api)(?:\/|$)/;

/**
 * Whether a page may be indexed: a live locale, not a private or tool page, and /inspect only
 * bare (with a query it is a reader's settings or view: `noindex`, canonical to the bare page).
 */
export function indexable(url: Pick<URL, 'pathname' | 'search'>): boolean {
	const { locale, rest } = localeOfPath(url.pathname);
	if (!isLive(locale)) return false;
	if (NEVER_INDEXED.test(rest)) return false;
	if (rest === '/inspect' && url.search !== '') return false;
	return true;
}

/** The page path under any locale prefix ("/zh-hans/cases" → "/cases"). */
export const pagePath = (url: Pick<URL, 'pathname'>): string => localeOfPath(url.pathname).rest;

/** Every live locale (for the sitemap and the menu). */
export const liveLocales = (): readonly LiveLocale[] => LIVE_LOCALES;
