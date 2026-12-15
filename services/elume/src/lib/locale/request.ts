/**
 * The locale a request renders in, decided by its URL alone (the path's prefix; English at the
 * root). No cookie, header or query overrides it: `?lang=` and a planned locale's prefix are
 * redirected before this is asked (url.ts).
 */
import {
	DEFAULT_LOCALE,
	isServed,
	keyOf,
	REGISTRY,
	type LangKey,
	type ServedLocale
} from './registry.ts';
import { localeOfPath } from './url.ts';

/** The served locale a path renders in (a planned locale's path is redirected before this). */
export function requestLocale(url: Pick<URL, 'pathname'>): ServedLocale {
	const { locale } = localeOfPath(url.pathname);
	return isServed(locale) ? locale : 'en';
}

/** The string tables' key for a request (what `i18n.code` is during its render). */
export const requestLang = (url: Pick<URL, 'pathname'>): LangKey => keyOf(requestLocale(url));

/** `<html lang>` (and `dir`) for a render in `locale`, in the first chunk (app.html writes `en`). */
export function withHtmlLang(html: string, locale: ServedLocale): string {
	const { htmlLang, dir } = REGISTRY[locale];
	const shell = REGISTRY[DEFAULT_LOCALE];
	if (htmlLang === shell.htmlLang && dir === shell.dir) return html;
	return html.replace('<html lang="en">', `<html lang="${htmlLang}" dir="${dir}">`);
}
