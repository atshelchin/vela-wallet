/**
 * `GET /extension/latest.json` — the browser extension's own release feed
 * (spec 111 D8): the extension is distributed by Vela itself, not through the
 * Chrome Web Store, so it asks here whether a newer version is out and, if so,
 * shows a notice linking to the download page. It never installs anything.
 *
 * 200 `{version, tag, download, page}` when the latest Release carries the
 * extension's zip; 503 `{error}` (no-store) when that is not known. Public
 * data, so any origin may read it (`Access-Control-Allow-Origin: *`).
 */
import { serveExtensionFeed } from '#lib/server/downloads.ts';
import { depsFor } from '#lib/server/downloads-edge.ts';
import type { RequestHandler } from './$types';

export const prerender = false;

export const GET: RequestHandler = () => serveExtensionFeed(depsFor());
