/**
 * `/desktop/releases/*` — the desktop updater's feed address
 * (`app-desktop/vela-wallet/src/updater.rs`, `RELEASE_FEED_URL` =
 * `…/desktop/releases/stable.json`). No feed was ever published here, and every
 * shipped desktop build has its updater off (no signing key, so it asks no
 * server). Since spec 111 D9 the desktop app is gone, so there never will be one.
 *
 * Answered 410 Gone, as JSON, not redirected: whatever asks here is a program,
 * and a redirect to an HTML page would hand it a document it cannot read and
 * might retry forever; 410 says, in the one word an HTTP client understands,
 * that the resource is gone for good. A person is pointed at the page.
 */
import type { RequestHandler } from './$types';

export const prerender = false;

export const GET: RequestHandler = () =>
	new Response(
		JSON.stringify({
			error: 'gone',
			reason: 'The Vela desktop app has been discontinued; there is no desktop release feed.',
			page: 'https://getvela.app/get-started'
		}),
		{
			status: 410,
			headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' }
		}
	);
