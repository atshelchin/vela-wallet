// Security headers on every server response (pages and API). Static and
// prerendered files get the same from `_headers` (project root).
// The language of a render is its URL's (#lib/locale/url.ts): `?lang=` and a planned locale's
// prefix are redirected first (#lib/server/locale-request.ts); nothing else decides it.
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Handle } from '@sveltejs/kit/hooks';
import { TZ_COOKIE } from '#lib/locale/zone.ts';
import { withSecurityHeaders } from '#lib/server/headers.ts';
import { localeRedirect, withLocaleHeaders, zoneOfCookie } from '#lib/server/locale-request.ts';
import type { LocaleCode } from '#lib/ui/i18n/locales.ts';
import { requestLang, requestLocale, withHtmlLang } from '#lib/ui/i18n/request-lang.ts';

// Each request renders in its own interface language and time zone (see `i18n`'s `perRequest`
// and #lib/locale/zone.ts): concurrent renders must not share one module-wide value.
const slot = new AsyncLocalStorage<{ code: LocaleCode; zone?: string }>();
(globalThis as { __elumeLocale?: unknown }).__elumeLocale = slot;

export const handle: Handle = async ({ event, resolve }) => {
	const { url } = event;
	const redirect = localeRedirect(url);
	if (redirect) return withSecurityHeaders(redirect, url.pathname);
	// The page, its <title>, description and alternates, and `<html lang>` are in the URL's
	// language; times are in the reader's zone once the browser has said it (else UTC).
	const locale = requestLocale(url);
	const zone = zoneOfCookie(event.cookies.get(TZ_COOKIE));
	const response = await slot.run({ code: requestLang(url), zone }, () =>
		resolve(event, { transformPageChunk: ({ html }) => withHtmlLang(html, locale) })
	);
	return withSecurityHeaders(withLocaleHeaders(response, url), url.pathname);
};
