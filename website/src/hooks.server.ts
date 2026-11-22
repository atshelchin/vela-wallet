// Every page is prerendered, so this runs at build time only. It sets <html lang> to the page's language (the app
// pages are English here and set their own in the browser, src/routes/+layout.svelte), and puts the
// visitor-statistics tag in the <head> of each page of the real site (src/lib/analytics.ts).
import type { Handle } from '@sveltejs/kit/hooks';
import { SITE } from '#lib/config.ts';
import { ANALYTICS_TAG, countsVisitors } from '#lib/analytics.ts';
import { localeOfSegment } from '#lib/i18n/locales.ts';

const counted = countsVisitors(SITE);

export const handle: Handle = ({ event, resolve }) => {
	const lang = localeOfSegment((event.params as { lang?: string }).lang) ?? 'en';
	return resolve(event, {
		transformPageChunk: ({ html }) => {
			const page = html.replace('%sub3.lang%', lang);
			return counted ? page.replace('</head>', `\t${ANALYTICS_TAG}\n\t</head>`) : page;
		}
	});
};
