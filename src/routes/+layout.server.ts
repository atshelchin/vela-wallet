// The interface language the server renders in: the cookie the page sets
// (app.html reads `?lang=`, the saved choice and the browser's languages, and
// keeps it). Prerendered pages are built in English; app.html keeps them hidden
// until the chosen language is applied. (`url.searchParams` is not read here:
// prerendered pages may not.)
import { building } from '$app/env';
import { localeOf } from '#lib/ui/i18n/locales.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ cookies, url }) => {
	// /embed follows its own `lang` or the browser, never the cookie (decided in the page).
	if (building || url.pathname.startsWith('/embed')) return { lang: null };
	return { lang: localeOf(cookies.get('elume.lang'))?.code ?? null };
};
