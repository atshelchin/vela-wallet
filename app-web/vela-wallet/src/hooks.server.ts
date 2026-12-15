import type { Handle } from '@sveltejs/kit/hooks';
import {
	toLocale,
	textDirectionOf,
	FALLBACK_LOCALE,
	removedLocaleTarget
} from '#lib/i18n/locales.ts';
import { corePreloadTag } from '#lib/core/preload.ts';
import { withWalletHeaders } from '#lib/security-headers.ts';

/**
 * Stamp `<html lang dir>` from the route's [locale] param (app.html carries
 * %lang%/%dir% placeholders). Deliberately wasm-free: this runs on the
 * deployed Worker for non-prerendered responses, so direction comes from the
 * static registry in locales.ts — `messages.test.ts` pins that registry to the
 * engine's `dir()` so the two cannot drift.
 *
 * And the core's wasm preload, on the routes that boot the core (perf-3): a
 * URL string, still no wasm in the Worker.
 *
 * And §35's headers (`#lib/security-headers.ts`) on every response the Worker
 * renders, for the host it is served to (passkeys denied under `getvela.app`,
 * spec 113) — the prerendered pages and assets carry them from `_headers`.
 *
 * And spec 111 D7: a page of a locale Vela no longer ships (`/ja/wallet`,
 * `/zh-TW/pay?…`) is not prerendered any more, so it reaches this Worker —
 * it answers 308 to the locale the old one resolves to (any Chinese → `zh`,
 * the rest → `en`), path and query kept. Bookmarks and shared links keep
 * working; nothing old is a 404.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const moved = removedLocaleTarget(event.url.pathname);
	if (moved !== null) {
		return withWalletHeaders(
			new Response(null, {
				status: 308,
				headers: {
					location: `${moved}${event.url.search}`,
					'cache-control': 'public, max-age=3600'
				}
			}),
			event.url.hostname
		);
	}
	const locale = toLocale(event.params.locale ?? '') ?? FALLBACK_LOCALE;
	const response = await resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace('%lang%', locale)
				.replace('%dir%', textDirectionOf(locale))
				.replace('%vela.corePreload%', corePreloadTag(event.route.id))
	});
	return withWalletHeaders(response, event.url.hostname);
};
