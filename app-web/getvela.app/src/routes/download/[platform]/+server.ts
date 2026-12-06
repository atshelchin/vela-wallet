/**
 * `GET /download/<platform>` — the stable entry per platform (spec 065, A3).
 *
 * The page links here and nowhere else, so it never names a version: a new
 * Release moves the button by itself. Since spec 111 D9 the one platform is
 * the browser extension.
 *
 * - `extension`: the file, or — while the Release does not carry it — the page
 *   saying so; never a 404.
 * - a desktop id (`macos-arm64`, `windows-x64`, …): the desktop app is gone, but
 *   its download links are in old pages, bookmarks and messages. A person
 *   following one wanted Vela on their computer, so they are sent, permanently
 *   (308), to the page that says what Vela is now: the web wallet, nothing to
 *   install, and the extension. Not straight to the web wallet: someone who
 *   clicked "download" should be told why there is no download before being
 *   handed something else.
 * - anything else: the page, as for a file the Release does not carry. There
 *   is no phone id, and never was.
 */
import { isPlatformId, isRetiredPlatformId } from '#lib/downloads/platforms.ts';
import { serveDownload, unavailable } from '#lib/server/downloads.ts';
import { depsFor } from '#lib/server/downloads-edge.ts';
import type { RequestHandler } from './$types';

export const prerender = false;

export const GET: RequestHandler = async (event) => {
	const id = event.params.platform;
	if (isRetiredPlatformId(id)) {
		return new Response(null, {
			status: 308,
			headers: { Location: '/get-started', 'Cache-Control': 'public, max-age=86400' }
		});
	}
	if (!isPlatformId(id)) return unavailable(id, event.request);
	return serveDownload(id, event.request, depsFor());
};
