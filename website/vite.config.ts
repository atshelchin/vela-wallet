import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
	// The API and relay this build talks to: api.sub3.dev, or a local `wrangler dev` (PUBLIC_SUB3_API).
	const api = new URL(env.PUBLIC_SUB3_API ?? 'https://api.sub3.dev');
	const ws = `${api.protocol === 'https:' ? 'wss:' : 'ws:'}//${api.host}`;
	// CSP host sources, e.g. https://api.sub3.dev and wss://api.sub3.dev (typed as Kit's CSP source strings).
	type HostSource = `${string}://${string}.${string}`;
	const apiSources = [api.origin, ws] as HostSource[];

	return {
		envPrefix: ['VITE_', 'PUBLIC_'],
		plugins: [
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter(),
				// sub3.dev's pages talk to the user's wallet: no script but our own, and nothing to connect to but the
				// API and relay. 'wasm-unsafe-eval' lets the transport compile its WebAssembly.
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'script-src': ['self', 'wasm-unsafe-eval'],
						'style-src': ['self', 'unsafe-inline'],
						'img-src': ['self', 'data:', 'https:'],
						'connect-src': ['self', ...apiSources],
						'font-src': ['self'],
						'object-src': ['none'],
						'base-uri': ['none'],
						'form-action': ['self']
					}
				}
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
	};
});
