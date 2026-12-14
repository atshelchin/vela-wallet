/**
 * Locale URLs. English is at the root (and is `x-default`); every other locale is under its
 * registry prefix (`/zh-hans/cases`). The language of a page is decided by its URL alone: no
 * cookie, no header, no query overrides it.
 *
 * - `localeOfPath`: which locale a path is in, and the page path under the prefix.
 * - `localePath`: a page path in a locale (what every internal link goes through).
 * - `langRedirect` / `prefixRedirect`: the redirects the server answers before rendering.
 */
import { matchTag } from './negotiate.ts';
import { DEFAULT_LOCALE, isServed, LOCALE_CODES, REGISTRY, type LocaleCode } from './registry.ts';

/** Prefix → locale, for the prefixed locales. */
const BY_PREFIX = new Map<string, LocaleCode>(
	LOCALE_CODES.filter((c) => REGISTRY[c].prefix).map((c) => [REGISTRY[c].prefix, c])
);

/** Every registry prefix (any status), for the `reroute` hook. */
export const PREFIXES: readonly string[] = [...BY_PREFIX.keys()];

/**
 * Paths that are not pages and never take a locale prefix: the API, the embeddable report (it
 * takes `lang` from its embedder), machine files, the build's assets.
 */
const MACHINE =
	/^\/(?:api|embed|_app|\.well-known|llms\.txt|llms-full\.txt|robots\.txt|sitemap\.xml|sitemaps|favicon\.ico|logo\.svg|og|showcase)(?:\/|$)/;

export const isPagePath = (path: string) => !MACHINE.test(path);
export const isEmbedPath = (path: string) => path === '/embed' || path.startsWith('/embed/');

export interface PathLocale {
	/** The locale the path is in (English when it has no prefix). */
	locale: LocaleCode;
	/** The page path without the prefix ("/" for a locale's home). */
	rest: string;
	/** Whether the path starts with a registry prefix. */
	prefixed: boolean;
}

/** The locale a pathname is in: its first segment if that is a registry prefix, else English. */
export function localeOfPath(pathname: string): PathLocale {
	const m = /^\/([^/]+)(\/.*)?$/.exec(pathname);
	const hit = m ? BY_PREFIX.get(m[1]) : undefined;
	if (!m || !hit) return { locale: DEFAULT_LOCALE, rest: pathname || '/', prefixed: false };
	return { locale: hit, rest: m[2] || '/', prefixed: true };
}

/**
 * A page path in `locale`: "/cases" → "/zh-hans/cases"; "/" → "/zh-hans" (no trailing slash,
 * the site's rule). A query or a fragment on `path` is kept. English paths are unchanged.
 */
export function localePath(locale: LocaleCode, path: string): string {
	const prefix = REGISTRY[locale].prefix;
	const page = path.startsWith('/') ? path : `/${path}`;
	if (!prefix) return page;
	// The home: "/zh-hans", with its query or fragment straight after.
	if (page === '/' || page.startsWith('/?') || page.startsWith('/#')) {
		return `/${prefix}${page.slice(1)}`;
	}
	return `/${prefix}${page}`;
}

/**
 * A path from the site's root, whatever form `resolve()` gave it: during a server render SvelteKit
 * makes paths relative to the page ("./cases", "../../cases"), which a locale prefix cannot be put
 * in front of. The site has no base path, so the root is "/".
 */
export function rooted(path: string): string {
	const m = /^((?:\.{1,2}(?:\/|$))+)(.*)$/.exec(path);
	return m ? `/${m[2]}` : path;
}

export interface Redirect {
	status: 301 | 307;
	location: string;
}

/**
 * `?lang=` (the old way to name a language): a permanent redirect to the same page in that
 * locale's URL, `lang` removed and the rest of the query kept. The fragment is never touched (the
 * server never sees it, and the browser keeps it across the redirect: a pasted request survives).
 * A locale that is not served (planned) or a code the registry does not know: a temporary
 * redirect to the English page. /embed keeps its own `lang` (its embedder's choice).
 */
export function langRedirect(url: URL): Redirect | null {
	if (!url.searchParams.has('lang')) return null;
	const { rest } = localeOfPath(url.pathname);
	if (!isPagePath(rest)) return null;
	const asked = matchTag(url.searchParams.get('lang'));
	const params = new URLSearchParams(url.search);
	params.delete('lang');
	const query = params.toString();
	const served = asked !== null && isServed(asked);
	return {
		status: served ? 301 : 307,
		location: localePath(served ? asked : DEFAULT_LOCALE, rest) + (query ? `?${query}` : '')
	};
}

/** A planned locale's URL: a temporary redirect to the English page (query kept). */
export function prefixRedirect(url: URL): Redirect | null {
	const { locale, rest, prefixed } = localeOfPath(url.pathname);
	if (!prefixed || isServed(locale) || !isPagePath(rest)) return null;
	return { status: 307, location: `${rest}${url.search}` };
}
