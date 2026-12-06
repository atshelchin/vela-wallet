/**
 * Server hooks — CORS for `/api/*`, the `<html lang>` attribute, and the locale
 * alias redirects (spec 059).
 *
 * The web wallet is served from a different origin (e.g. https://wallet.getvela.app)
 * than these API routes (https://getvela.app/api/*), so browser calls are
 * cross-origin and need CORS headers + preflight handling. The native app isn't
 * affected (CORS is browser-only).
 *
 * Access is restricted to the getvela.app domain family (+ localhost for dev),
 * not "*": these endpoints are otherwise reachable by anyone via curl regardless
 * of CORS, so the real protection is each route's own rate-limit/token — but we
 * still scope the browser-allowed origins as defence in depth.
 */
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { splitLocalePath } from '#lib/i18n/locales.ts';
import { aliasRedirect } from '#lib/i18n/redirect.ts';
import { applySiteHeaders } from '#lib/security-headers.ts';

/** Any https getvela.app (sub)domain, plus localhost/127.0.0.1 on any port for dev. */
function isAllowedOrigin(origin: string | null): boolean {
	if (!origin) return false;
	if (origin === 'https://getvela.app') return true;
	if (/^https:\/\/([a-z0-9-]+\.)+getvela\.app$/.test(origin)) return true;
	if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
	return false;
}

function corsHeaders(origin: string): Record<string, string> {
	return {
		'Access-Control-Allow-Origin': origin,
		'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
		'Access-Control-Allow-Headers': 'Content-Type',
		'Access-Control-Max-Age': '86400',
		Vary: 'Origin'
	};
}

export const handle: Handle = async ({ event, resolve }) => {
	const isApi = event.url.pathname.startsWith('/api/');
	const origin = event.request.headers.get('origin');
	const allowed = isApi && isAllowedOrigin(origin);

	// Preflight: answer OPTIONS for allowed cross-origin API requests directly.
	if (isApi && event.request.method === 'OPTIONS') {
		return allowed
			? new Response(null, { status: 204, headers: corsHeaders(origin!) })
			: new Response(null, { status: 403 });
	}

	if (!isApi) {
		const to = aliasRedirect(event.url);
		if (to) redirect(308, to);
	}

	// `<html lang>` lives outside the app root, so it cannot be set from a
	// component. `transformPageChunk` runs during prerendering too, which is the
	// only reason a statically-built page can carry a per-locale lang (FR-014).
	const { locale } = splitLocalePath(event.url.pathname);
	const response = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', locale)
	});

	if (allowed) {
		for (const [k, v] of Object.entries(corsHeaders(origin!))) {
			response.headers.set(k, v);
		}
	}
	// The project's _headers rules, for the responses the Worker renders: this
	// origin never asks for a passkey, so nothing it serves may (spec 080), and
	// nothing it serves is framed (§35) — #lib/security-headers.ts.
	applySiteHeaders(response.headers);
	return response;
};
