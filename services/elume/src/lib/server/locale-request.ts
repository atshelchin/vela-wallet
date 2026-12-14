/**
 * What the server does with a request's locale before and after rendering it (hooks.server.ts),
 * kept apart from the hook so it can be tested without a server:
 * - redirects: `?lang=` → the locale's URL (permanent; temporary when that locale is not
 *   served), a planned locale's prefix → the English page (temporary);
 * - headers on the answer: `Content-Language`, and `X-Robots-Tag: noindex` on anything that may
 *   not be indexed (a preview locale, a private or tool page, the API).
 */
import { REGISTRY } from '#lib/locale/registry.ts';
import { langRedirect, prefixRedirect } from '#lib/locale/url.ts';
import { indexable } from '#lib/seo/site.ts';
import { requestLocale } from '#lib/locale/request.ts';
import { validZone } from '#lib/locale/zone.ts';

/** The redirect a request gets before anything renders, or null. */
export function localeRedirect(url: URL): Response | null {
	const r = langRedirect(url) ?? prefixRedirect(url);
	if (!r) return null;
	return new Response(null, {
		status: r.status,
		headers: {
			location: r.location,
			// A temporary one must not be kept: the locale goes live at some point.
			...(r.status === 301 ? {} : { 'cache-control': 'no-store' })
		}
	});
}

/** The reader's zone from the `elume.tz` cookie, if it names one (else the render says UTC). */
export const zoneOfCookie = (value: string | undefined): string | undefined =>
	validZone(value) ?? undefined;

/** Adds the locale's headers to a rendered answer (in place, else on a copy). */
export function withLocaleHeaders(response: Response, url: URL): Response {
	const set = (h: Headers) => {
		const type = h.get('content-type') ?? '';
		if (type.startsWith('text/html'))
			h.set('content-language', REGISTRY[requestLocale(url)].htmlLang);
		if (!indexable(url) || url.pathname.startsWith('/api/')) h.set('x-robots-tag', 'noindex');
	};
	try {
		set(response.headers);
		return response;
	} catch {
		const copy = new Response(response.body, response);
		set(copy.headers);
		return copy;
	}
}
