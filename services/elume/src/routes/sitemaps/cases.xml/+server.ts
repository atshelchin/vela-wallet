// GET /sitemaps/cases.xml: every recorded case, in every live locale; a
// case's date is its recording's (what its page shows).
import { urlset, XML_HEADERS } from '#lib/seo/sitemap.ts';
import { loadSnapshot, recordedIds } from '#lib/ui/showcase/snapshots.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const pages = [];
	for (const id of recordedIds()) {
		const s = await loadSnapshot(id);
		pages.push({ path: `/cases/${id}`, lastmod: s.recordedAt });
	}
	return new Response(urlset(pages), { headers: XML_HEADERS });
};
