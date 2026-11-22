import { defineConfig } from 'vitest/config';
import { loadEnv, type Plugin } from 'vite';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { ANALYTICS_ORIGIN, countsVisitors } from './src/lib/analytics.ts';

export default defineConfig(({ mode, command }) => {
	const env = loadEnv(mode, process.cwd(), 'PUBLIC_');
	const environment = env.PUBLIC_SUB3_ENVIRONMENT ?? (command === 'serve' ? 'local' : 'production');
	// Only the isolated Anvil stack (npm run dev -- --anvil) has unlocked accounts behind /__local/rpc.
	const anvil = environment === 'local' && env.PUBLIC_SUB3_LOCAL_CHAIN === 'anvil';
	// Where this build is served, and the API it talks to. Production is https://sub3.dev and the sandbox
	// https://sub3.dev/sandbox: the same Worker serves both, the site and its API (/v1, /relay) under the same base.
	// PUBLIC_SUB3_SITE and PUBLIC_SUB3_API override them (staging, local `wrangler dev`).
	const local = command === 'serve' || environment === 'local';
	const site = new URL(
		env.PUBLIC_SUB3_SITE ??
			(local
				? 'http://localhost:5317'
				: environment === 'sandbox'
					? 'https://sub3.dev/sandbox'
					: 'https://sub3.dev')
	);
	const api = new URL(
		env.PUBLIC_SUB3_API ?? (local ? 'http://127.0.0.1:8317' : site.href.replace(/\/$/, ''))
	);
	// The site's path is the build's base: '' for https://sub3.dev, '/sandbox' for the sandbox.
	const base = site.pathname.replace(/\/$/, '') as '' | `/${string}`;
	const ws = `${api.protocol === 'https:' ? 'wss:' : 'ws:'}//${api.host}`;
	// CSP host sources, e.g. https://sub3.dev and wss://sub3.dev (typed as Kit's CSP source strings).
	type HostSource = `${string}://${string}.${string}`;
	const apiSources = [api.origin, ws] as HostSource[];
	// The real site loads its visitor statistics from here and reports to it (src/lib/analytics.ts).
	const analyticsSources = countsVisitors(site.href) ? [ANALYTICS_ORIGIN as HostSource] : [];

	const localWalletGuard: Plugin = {
		name: 'sub3-local-wallet',
		apply: 'serve',
		configureServer(server) {
			server.middlewares.use((request, response, next) => {
				if (!request.url?.startsWith('/__local/rpc')) return next();
				// Prevent other websites from submitting transactions to unlocked development accounts.
				if (
					!anvil ||
					request.method !== 'POST' ||
					request.headers.origin !== `http://${request.headers.host}` ||
					!request.headers['content-type']?.startsWith('application/json')
				) {
					response.writeHead(403);
					response.end('Local wallet requests must come from this development page.');
					return;
				}
				next();
			});
		}
	};

	return {
		envPrefix: ['VITE_', 'PUBLIC_'],
		server: {
			// The contract ABI lives in the repository's interfaces/ (src/lib/contract.ts, /abi.json), the specification
			// in docs/ (src/lib/spec.ts, /spec).
			fs: { allow: ['../interfaces', '../docs'] },
			proxy:
				command === 'serve' && anvil
					? { '/__local/rpc': { target: 'http://127.0.0.1:8547', rewrite: () => '/' } }
					: undefined
		},
		plugins: [
			localWalletGuard,
			sveltekit({
				// Isolated browser fixtures must not overwrite a running developer's generated CSP/config.
				outDir: process.env.SUB3_KIT_OUT_DIR ?? '.svelte-kit',
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				adapter: adapter(),
				paths: { base },
				// sub3.dev's pages talk to the user's wallet: no script but our own, and nothing to connect to but the
				// API and relay. 'wasm-unsafe-eval' lets the transport compile its WebAssembly. The one exception is
				// the visitor statistics on the real site: that host's script runs on every page, the hosted ones too.
				csp: {
					mode: 'hash',
					directives: {
						'default-src': ['self'],
						'script-src': ['self', 'wasm-unsafe-eval', ...analyticsSources],
						'style-src': ['self', 'unsafe-inline'],
						// Verified merchant logos come from the API (https:, or a local API over http).
						'img-src': ['self', 'data:', 'https:', api.origin as HostSource],
						'connect-src': ['self', ...apiSources, ...analyticsSources],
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
