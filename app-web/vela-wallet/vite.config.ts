import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import cloudflareAdapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { withBrotliCoreAdapter } from './scripts/wasm-brotli.mjs';
import { createHash } from 'node:crypto';
import { CSP_DIRECTIVES } from './src/lib/security-headers.ts';

/**
 * `docs/design/onboarding/launch` holds the launch scene every platform is
 * generated from (scripts/gen-launch.mjs) and the timeline vectors they are all
 * tested against. It lives OUTSIDE this app; the browser tests import the
 * vectors from there, so the dev server may serve that one directory.
 */
const LAUNCH_SCENE = fileURLToPath(new URL('../../docs/design/onboarding/launch', import.meta.url));

/**
 * §35 (review 1-1): the hosted wallet's CSP, hash-based. SvelteKit hashes its
 * own inline scripts; `app.html`'s one render-blocking script (theme, text
 * scale, the launch and intro gates) is hashed here, from the file itself, so
 * an edit to it can never ship unhashed — the page would refuse to run it.
 */
function appHtmlScriptHash(): string {
	const html = readFileSync(fileURLToPath(new URL('./src/app.html', import.meta.url)), 'utf8');
	const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
	if (scripts.length !== 1)
		throw new Error(`app.html: expected one inline script, got ${scripts.length}`);
	return `sha256-${createHash('sha256').update(scripts[0][1], 'utf8').digest('base64')}`;
}

/** The plugin's options; SvelteKit 3 exports no name for them. */
type KitOptions = NonNullable<Parameters<typeof sveltekit>[0]>;

const WALLET_CSP: NonNullable<KitOptions['csp']> = {
	mode: 'hash',
	directives: {
		...Object.fromEntries(Object.entries(CSP_DIRECTIVES).map(([k, v]) => [k, [...v]])),
		'script-src': [...CSP_DIRECTIVES['script-src'], appHtmlScriptHash()]
	} as NonNullable<KitOptions['csp']>['directives']
};

/**
 * The version and commit every page of this build reports (spec 064 §3).
 *
 * VERSION is `package.json`'s — the one declared version this app has, and
 * the one the release gate checks against the release branch's name.
 *
 * COMMIT, first that answers: `VELA_GIT_COMMIT` (CI sets it from the commit it
 * checked out), `WORKERS_CI_COMMIT_SHA` (Cloudflare's build, which deploys the
 * web wallet from the `released` branch), `git rev-parse` (a developer's
 * machine), and otherwise the word `unknown` — never a constant that looks
 * like a commit.
 */
function buildIdentity(): { version: string; commit: string } {
	const pkg = JSON.parse(
		readFileSync(fileURLToPath(new URL('./package.json', import.meta.url)), 'utf8')
	) as { version: string };
	const fromEnv = process.env.VELA_GIT_COMMIT || process.env.WORKERS_CI_COMMIT_SHA;
	let commit = fromEnv?.trim();
	if (!commit) {
		try {
			commit = execFileSync('git', ['rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] })
				.toString()
				.trim();
		} catch {
			commit = '';
		}
	}
	return { version: pkg.version, commit: commit ? commit.slice(0, 7) : 'unknown' };
}
const BUILD = buildIdentity();

export default defineConfig({
	define: {
		__VELA_VERSION__: JSON.stringify(BUILD.version),
		__VELA_COMMIT__: JSON.stringify(BUILD.commit),
		// §28: the dev server's opt-in to production writes. Meaningless in a
		// build: only the dev server installs the guard.
		__VELA_ALLOW_PRODUCTION_WRITES__: JSON.stringify(process.env.VELA_ALLOW_PRODUCTION_WRITES ?? '')
	},
	server: {
		fs: { allow: [LAUNCH_SCENE] },
		// The tests' own output (traces, screenshots) is no source: a dev server
		// watching it reloads the very page a live test is driving.
		watch: { ignored: ['**/e2e/**/.results/**', '**/e2e/**/.shots/**', '**/test-results/**'] }
	},
	plugins: [
		sveltekit({
			// Spec 038: poll the deployed version so a deploy mid-session turns
			// the next navigation into a full load (see +layout.svelte).
			version: { pollInterval: 60_000 },
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			csp: WALLET_CSP,
			// The core's wasm at brotli 11, and the Worker that serves it (perf-4).
			adapter: withBrotliCoreAdapter(cloudflareAdapter())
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
					exclude: ['src/lib/server/**'],
					setupFiles: ['./vitest-setup-client.ts']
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
