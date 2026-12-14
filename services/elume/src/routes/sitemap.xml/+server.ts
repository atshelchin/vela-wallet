// GET /sitemap.xml: the sitemap index (#lib/seo/sitemap.ts).
import { sitemapIndex, XML_HEADERS } from '#lib/seo/sitemap.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => new Response(sitemapIndex(), { headers: XML_HEADERS });
