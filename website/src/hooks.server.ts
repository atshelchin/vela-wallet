// Every page is prerendered, so this runs at build time only: it puts the visitor-statistics tag in the <head> of
// each page of the real site (src/lib/analytics.ts), the browser-only hosted pages included.
import type { Handle } from '@sveltejs/kit/hooks';
import { SITE } from '#lib/config.ts';
import { ANALYTICS_TAG, countsVisitors } from '#lib/analytics.ts';

const counted = countsVisitors(SITE);

export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) =>
			counted ? html.replace('</head>', `\t${ANALYTICS_TAG}\n\t</head>`) : html
	});
