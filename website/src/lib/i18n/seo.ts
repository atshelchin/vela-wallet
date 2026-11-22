// What search engines and agents read about a page: its canonical URL in each language and whether it is indexed.
// Only https://sub3.dev itself is indexed. The sandbox (https://sub3.dev/sandbox) is the same site on a test network,
// and staging and local builds are copies: they all say noindex, so that no copy competes with the real pages.
import { ENVIRONMENT, SITE } from '../config';
import { PRODUCTION_SITE } from '../docs/sites';
import { LOCALES, segmentOf, type Locale } from './locales';
import type { ContentPath } from './links';

export const INDEXED = ENVIRONMENT === 'production' && SITE.replace(/\/$/, '') === PRODUCTION_SITE;

/** The absolute URL of a content page in `locale` on this deployment: https://sub3.dev/ja/docs. */
export function pageUrl(path: ContentPath, locale: Locale, site: string = SITE): string {
	const segment = segmentOf(locale);
	const rest = path === '/' ? '' : path;
	const tail = segment ? `/${segment}${rest}` : rest;
	return `${site.replace(/\/$/, '')}${tail || '/'}`;
}

/** hreflang alternates of a content page: every language, and x-default for English. */
export function alternates(
	path: ContentPath,
	site: string = SITE
): { hreflang: string; href: string }[] {
	return [
		...LOCALES.map((locale) => ({ hreflang: locale, href: pageUrl(path, locale, site) })),
		{ hreflang: 'x-default', href: pageUrl(path, 'en', site) }
	];
}
