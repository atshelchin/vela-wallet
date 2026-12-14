/**
 * The security headers, in one place: the CSP directives SvelteKit adds
 * nonces/hashes to (`csp` in vite.config.ts), and the headers every response
 * gets (src/hooks.server.ts for server-rendered pages and the API, `_headers`
 * for static and prerendered files; `scripts/check-headers.mjs` and
 * security.spec.ts keep the two in step).
 */
import { createHash } from 'node:crypto';
import { ETHEREUM_DATA } from '../hosts.ts';

type Source = string;

/**
 * Content-Security-Policy, without `frame-ancestors` (a `<meta>` CSP on a
 * prerendered page cannot carry it; it is sent as its own header instead).
 * `extraScripts`: hashes of the inline scripts in src/app.html.
 * `analyticsScript`: the analytics tracker's URL (#lib/analytics/analytics.ts),
 * allowed as exactly that file: a source with a path not ending in "/" matches
 * only that path (CSP3 path-part matching, as Chrome, Firefox and Safari
 * implement it), so nothing else from its host can run, the tracker's
 * separately loaded session-replay recorder (`replay.js`) included.
 */
export function cspDirectives(
	extraScripts: Source[] = [],
	analyticsScript?: string | null
): Record<string, Source[]> {
	return {
		'default-src': ['self'],
		// The core and revm are WebAssembly; solc runs as wasm in a blob worker.
		'script-src': [
			'self',
			'wasm-unsafe-eval',
			...extraScripts,
			...(analyticsScript ? [analyticsScript] : [])
		],
		// Svelte sets style attributes and transitions insert style rules.
		'style-src': ['self', 'unsafe-inline'],
		// The owner's data service for network and token logos: exactly that origin.
		'img-src': ['self', 'data:', ETHEREUM_DATA],
		// /scan can decode a recorded video the user picks: an object URL.
		'media-src': ['self', 'blob:'],
		'font-src': ['self'],
		// Broadly https: by design. The browser core talks to RPC URLs the user
		// chooses, the public RPC lists, Sourcify, Blockscout, 4byte, the ERC-7730
		// registry, CoW's API, solc's binaries and sub3: a fixed host list would
		// break the user's own RPC. Everything else stays tight. (So it cannot
		// stop what a script that is allowed to run posts: the analytics
		// tracker's limits are its tag, its config check and script-src.)
		'connect-src': ['self', 'https:'],
		// The QR scanner's module worker (self) and solc's worker (a blob URL).
		'worker-src': ['self', 'blob:'],
		'frame-src': ['self'],
		'object-src': ['none'],
		'base-uri': ['self'],
		'form-action': ['self']
	};
}

/** `'sha256-…'` of every inline `<script>` without a `src` in an HTML template. */
export function inlineScriptHashes(html: string): Source[] {
	const hashes: Source[] = [];
	for (const match of html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)) {
		hashes.push(`sha256-${createHash('sha256').update(match[1], 'utf8').digest('base64')}`);
	}
	return hashes;
}
