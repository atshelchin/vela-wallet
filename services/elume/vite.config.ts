import { mdsvex } from 'mdsvex';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { readFileSync } from 'node:fs';
import { wasmModule } from './vite/wasm-module.ts';
import { cspDirectives, inlineScriptHashes } from './src/lib/server/security.ts';
import { readWorkerVars } from './src/lib/server/worker-vars.ts';
import { analyticsConfig } from './src/lib/analytics/analytics.ts';

/** SignThis, beside Elume in services/ (spec 111 D12; src/lib/signthis/SIGNTHIS.md). */
const SIGNTHIS = '../signthis';

// The analytics settings (PUBLIC_ANALYTICS_*), from the Worker configuration: read at build
// time, since the CSP and the prerendered pages are built, not served by the Worker. The
// tracker runs only on PUBLIC_ANALYTICS_ORIGIN (#lib/analytics/analytics.ts).
const analytics = analyticsConfig(readWorkerVars(readFileSync('wrangler.jsonc', 'utf8')));

// The CSP (src/lib/server/security.ts). SvelteKit adds nonces (rendered pages)
// or hashes (prerendered ones) for its own scripts; the inline scripts of
// src/app.html are allowed by their hash, computed here so it never goes stale.
const csp = cspDirectives(
	inlineScriptHashes(readFileSync('src/app.html', 'utf8')),
	analytics?.script
);

export default defineConfig({
	// The legacy full report (`?view=full`) exists only in the e2e build (and the dev server), never
	// in the shipped bundle: a build-time constant, so the minifier drops it.
	define: {
		__ELUME_LEGACY_VIEW__: JSON.stringify(process.env.PUBLIC_ELUME_LEGACY_VIEW === '1'),
		__ELUME_ANALYTICS__: JSON.stringify(analytics)
	},
	// cargo/typegen scratch space; generated sources land in src/lib/core/generated.
	// fs.allow: the SignThis core is read from ../signthis (package.json `signthis.dev`, a link).
	server: { watch: { ignored: ['**/rust/target/**'] }, fs: { allow: [SIGNTHIS] } },
	plugins: [
		wasmModule(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				experimental: { async: true }
			},
			adapter: adapter(),
			preprocess: [mdsvex({ extensions: ['.svx', '.md'] })],
			extensions: ['.svelte', '.svx', '.md'],
			// as never: the directive names are SvelteKit's own typed union.
			csp: { mode: 'auto', directives: csp as never },
			experimental: { remoteFunctions: true }
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
