import { DEFAULT_LOCALE, resolveAlias, splitLocalePath } from './locales.ts';

/**
 * One canonical URL per page (contracts/routing.md §Must 308), and no dead
 * link for a language the site no longer serves (spec 111 D7/B12).
 *
 * The route matcher accepts only `zh` in canonical case, so a mis-cased tag
 * (`/ZH/`), a Chinese variant (`/zh-TW/`, `/zh-HK/`, `/zh-Hant/`, `/zh-CN/`) or
 * one of the thirteen removed locales (`/ja/`, `/pt-BR/`, `/fr-CA/`) would
 * otherwise 404. Each redirects permanently (308 preserves the method), with
 * the rest of the path and the query string intact — campaign links carry
 * `utm_*`, and a link someone shared years ago still lands on the same page:
 * any Chinese tag in Simplified Chinese, everything else in English (which
 * has no prefix).
 *
 * Deliberately NOT redirected:
 *  - any English path. `resolveAlias` only ever answers for a segment shaped
 *    like a language tag whose language is Chinese or one of the removed
 *    locales', and no route on this site is named one — but if a page called
 *    `/it` or `/id` is ever added, it would collide, and this comment is where
 *    to look.
 *  - `/en/…`. English has exactly one URL and it is unprefixed, so `/en/` is a
 *    404, not a redirect to `/` (FR-008).
 */
export function aliasRedirect(url: URL): string | null {
	const [, first = ''] = url.pathname.split('/');
	if (!first) return null;

	// Already a canonical prefix, or plain English — nothing to do.
	if (splitLocalePath(url.pathname).locale !== DEFAULT_LOCALE) return null;

	const target = resolveAlias(first);
	if (!target) return null;

	const rest = url.pathname.slice(first.length + 1);
	if (target === DEFAULT_LOCALE) return `${rest || '/'}${url.search}`;
	return `/${target}${rest}${url.search}`;
}
