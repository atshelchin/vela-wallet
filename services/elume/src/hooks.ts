// Universal hooks (server and browser). Locale URLs: a page under a locale prefix
// ("/zh-hans/cases") is the same route as its English page ("/cases"); the route files are not
// duplicated. Machine paths (the API, /embed, llms.txt, …) never take a prefix: under one they
// match no route (404). A prefix that is no registry locale's matches no route either (404).
import type { Reroute } from '@sveltejs/kit/hooks';
import { isPagePath, localeOfPath } from '#lib/locale/url.ts';

export const reroute: Reroute = ({ url }) => {
	const { prefixed, rest } = localeOfPath(url.pathname);
	if (prefixed && isPagePath(rest)) return rest;
};
