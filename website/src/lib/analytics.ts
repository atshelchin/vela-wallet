// Visitor statistics for sub3.dev: a self-hosted Rybbit at tj.appsdata.org. Its script is the one script on these
// pages that is not built from this repository; vite.config.ts lets it through the Content-Security-Policy and
// src/hooks.server.ts puts its tag in every page.
//
// No imports and no import.meta.env here: vite.config.ts loads this file too.

export const ANALYTICS_ORIGIN = 'https://tj.appsdata.org';
export const ANALYTICS_SITE_ID = 'd1b98320b26a';

/** Only the real site counts its visitors: https://sub3.dev and its sandbox, never staging, a demo or local
 *  development (their builds keep the policy of no script but our own). */
export function countsVisitors(site: string): boolean {
	return new URL(site).hostname === 'sub3.dev';
}

/** The tag as Rybbit documents it. The script reads its own `src` and `data-site-id`. */
export const ANALYTICS_TAG = `<script src="${ANALYTICS_ORIGIN}/api/script.js" data-site-id="${ANALYTICS_SITE_ID}" defer></script>`;
