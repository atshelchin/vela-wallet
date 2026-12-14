/**
 * The sitemaps: an index (/sitemap.xml) and one sitemap per kind of page (/sitemaps/pages.xml,
 * /sitemaps/cases.xml). They list only indexable pages, each in every live locale, and each
 * `<url>` carries the full hreflang set (each live locale and `x-default`), the same set the
 * page's own head declares (site.ts `alternates`), so the two never disagree.
 */
import { LIVE_LOCALES } from '#lib/locale/registry.ts';
import { absolute, alternates, SITE } from './site.ts';

/** The indexable pages besides each case (a request is never in a URL path, so /inspect is bare). */
export const PAGE_PATHS = ['/', '/inspect', '/cases', '/privacy', '/docs'] as const;

export const SITEMAPS = ['pages', 'cases'] as const;
export type SitemapName = (typeof SITEMAPS)[number];

const escapeXml = (s: string) =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface SitemapPage {
	path: string;
	/** ISO date the page's content last changed (a case: its recording), if known. */
	lastmod?: string;
}

/** One `<url>` per live locale of each page, each with the page's whole hreflang set. */
export function urlset(pages: readonly SitemapPage[]): string {
	const urls: string[] = [];
	for (const p of pages) {
		const links = alternates(p.path)
			.map(
				(a) =>
					`    <xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`
			)
			.join('\n');
		for (const l of LIVE_LOCALES) {
			urls.push(
				[
					'  <url>',
					`    <loc>${escapeXml(absolute(l, p.path))}</loc>`,
					...(p.lastmod ? [`    <lastmod>${escapeXml(p.lastmod.slice(0, 10))}</lastmod>`] : []),
					links,
					'  </url>'
				].join('\n')
			);
		}
	}
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
		...urls,
		'</urlset>',
		''
	].join('\n');
}

/** The index of the sitemaps. */
export function sitemapIndex(): string {
	return [
		'<?xml version="1.0" encoding="UTF-8"?>',
		'<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
		...SITEMAPS.map((n) => `  <sitemap><loc>${SITE}/sitemaps/${n}.xml</loc></sitemap>`),
		'</sitemapindex>',
		''
	].join('\n');
}

export const XML_HEADERS = {
	'content-type': 'application/xml; charset=utf-8',
	'cache-control': 'public, max-age=3600'
} as const;
