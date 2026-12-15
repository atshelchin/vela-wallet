// The language of every page, in page.data.i18n (src/lib/i18n). Content pages take it from their path (/ja/docs) and
// are prerendered in each language; the app pages take it from ?lang= in the browser, English without it.
import { browser } from '$app/env';
import { APP_ROUTES } from '#lib/i18n/links.ts';
import {
	DEFAULT_LOCALE,
	loadMessages,
	localeOfSegment,
	matchLocale,
	preferredLocale,
	type Locale
} from '#lib/i18n/index.ts';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ params, route, url }) => {
	let lang: Locale = DEFAULT_LOCALE;
	if (route.id && APP_ROUTES.includes(route.id)) {
		// Only in the browser: prerendering has no query string. `lang=auto`: the browser's own languages.
		if (browser) {
			const asked = url.searchParams.get('lang');
			lang =
				(asked === 'auto' ? preferredLocale(navigator.languages) : matchLocale(asked)) ??
				DEFAULT_LOCALE;
		}
	} else {
		lang = localeOfSegment((params as { lang?: string }).lang) ?? DEFAULT_LOCALE;
	}
	return { i18n: { locale: lang, messages: await loadMessages(lang) } };
};
