/**
 * Server hooks — the `<html lang>` attribute, the locale alias redirects
 * (spec 059) and the site's security headers.
 *
 * The site serves no cross-origin API any more: the last `/api/*` route, the
 * bug report, went with spec 111 D18, and its CORS handling with it.
 */
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { splitLocalePath } from '#lib/i18n/locales.ts';
import { aliasRedirect } from '#lib/i18n/redirect.ts';
import { applySiteHeaders } from '#lib/security-headers.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const to = aliasRedirect(event.url);
	if (to) redirect(308, to);

	// `<html lang>` lives outside the app root, so it cannot be set from a
	// component. `transformPageChunk` runs during prerendering too, which is the
	// only reason a statically-built page can carry a per-locale lang (FR-014).
	const { locale } = splitLocalePath(event.url.pathname);
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', locale)
	});

	// The project's _headers rules, for the responses the Worker renders: this
	// origin never asks for a passkey, so nothing it serves may (spec 080), and
	// nothing it serves is framed (§35) — #lib/security-headers.ts.
	applySiteHeaders(response.headers);
	return response;
};
