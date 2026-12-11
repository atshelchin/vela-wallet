// Links in the current language. Content pages carry the language in their path (/ja/docs); the app pages
// (dashboard, checkout, sign-in, wallet bridge) keep their URLs and carry it as ?lang=, English as no parameter at all.
import { resolve } from '$app/paths';
import type { ResolvedPathname } from '$app/types';
import { DEMO_SITE } from '../docs/sites';
import { locale } from './index';
import { segmentOf, type Locale } from './locales';

export type ContentPath = '/' | '/docs' | '/stats';
export type AppPath = '/dashboard' | '/checkout' | '/login' | '/connect' | '/account';

/** The route ids of the translated content pages, by their English path. */
export const CONTENT_ROUTES: Record<ContentPath, string> = {
	'/': '/[[lang=locale]]',
	'/docs': '/[[lang=locale]]/docs',
	'/stats': '/[[lang=locale]]/stats'
};

/** The app pages: language from ?lang=, English without it (docs/INTERFACES.md §3). */
export const APP_ROUTES: readonly string[] = [
	'/dashboard',
	'/checkout',
	'/login',
	'/connect',
	'/account'
];

export function localHref(path: ContentPath, lang: Locale = locale()): ResolvedPathname {
	const params = { lang: segmentOf(lang) || undefined };
	if (path === '/docs') return resolve('/[[lang=locale]]/docs', params);
	if (path === '/stats') return resolve('/[[lang=locale]]/stats', params);
	return resolve('/[[lang=locale]]', params);
}

export function appHref(path: AppPath, lang: Locale = locale()): ResolvedPathname {
	const base = resolve(path);
	return lang === 'en' ? base : (`${base}?lang=${lang}` as ResolvedPathname);
}

/** The content path of a route id, if it is a translated content page. */
export function contentPathOf(routeId: string | null): ContentPath | undefined {
	return (Object.entries(CONTENT_ROUTES) as [ContentPath, string][]).find(
		([, id]) => id === routeId
	)?.[0];
}

/** The demo (demo.sub3.dev, examples/node) in the reader's language: it takes ?lang= as the hosted pages do. */
export const demoHref = (lang: Locale = locale()): string =>
	lang === 'en' ? DEMO_SITE : `${DEMO_SITE}?lang=${lang}`;
