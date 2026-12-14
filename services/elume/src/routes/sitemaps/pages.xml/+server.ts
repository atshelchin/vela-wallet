// GET /sitemaps/pages.xml: the indexable pages other than the cases, in every live locale.
import { PAGE_PATHS, urlset, XML_HEADERS } from '#lib/seo/sitemap.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () =>
	new Response(urlset(PAGE_PATHS.map((path) => ({ path }))), { headers: XML_HEADERS });
