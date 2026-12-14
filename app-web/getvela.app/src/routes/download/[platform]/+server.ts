/**
 * `GET /download/<platform>` — the download links this site once handed out
 * (spec 065). Vela is the web wallet (spec 111 D15): it offers no download of
 * its own any more, but these links are in old pages, bookmarks and messages,
 * so each one is answered, permanently (308), with the page that says what to
 * do instead — never a 404.
 *
 * - `extension`: Vela's browser extension, retired. Its page says how to go
 *   on with the web wallet (the same passkey opens the same wallet) and how
 *   to install SignThis's own extension, the signing path that works without
 *   `getvela.app`.
 * - anything else (the desktop app's ids, `macos-arm64`, `windows-x64`, …; it
 *   went in D9): the page that says what Vela is now. There is no phone id,
 *   and never was.
 */
import type { RequestHandler } from './$types';

export const prerender = false;

/** Where each old link goes now. */
function movedTo(platform: string): string {
	return platform === 'extension' ? '/docs/vela-extension' : '/get-started';
}

export const GET: RequestHandler = (event) =>
	new Response(null, {
		status: 308,
		headers: {
			Location: movedTo(event.params.platform),
			'Cache-Control': 'public, max-age=86400'
		}
	});
