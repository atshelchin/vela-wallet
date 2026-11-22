// Every indexed page, in every language, with its alternates (hreflang): https://sub3.dev/sitemap.xml.
import { SITE } from '#lib/config.ts';
import type { ContentPath } from '#lib/i18n/links.ts';
import { LOCALES } from '#lib/i18n/locales.ts';
import { alternates, pageUrl } from '#lib/i18n/seo.ts';

export const prerender = true;

const CONTENT: ContentPath[] = ['/', '/docs', '/stats'];

export function GET() {
	const escape = (url: string) => url.replace(/&/g, '&amp;');
	const urls = CONTENT.flatMap((path) =>
		LOCALES.map((locale) => {
			const links = alternates(path)
				.map(
					(alt) =>
						`<xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${escape(alt.href)}"/>`
				)
				.join('');
			return `<url><loc>${escape(pageUrl(path, locale))}</loc>${links}</url>`;
		})
	);
	// The specification is English only.
	urls.push(`<url><loc>${escape(`${SITE.replace(/\/$/, '')}/spec`)}</loc></url>`);
	const body =
		'<?xml version="1.0" encoding="UTF-8"?>\n' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
		urls.join('\n') +
		'\n</urlset>\n';
	return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
