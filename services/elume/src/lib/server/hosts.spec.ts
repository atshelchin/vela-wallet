// The published host list (#lib/hosts.ts) against the hosts the core and the
// shells actually name: a host in the code that the list leaves out fails here.
// What each host is sent was read from the code paths and checked against a
// recorded run (T1, U1, C1: hosts, paths and JSON-RPC methods).
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
	ETHEREUM_DATA,
	HOSTS,
	chainDataUrl,
	chainIndexUrl,
	chainLogoUrl,
	tokenInfoUrl,
	tokenLogoUrl
} from '#lib/hosts.ts';
import { analyticsConfig, trackingConfigUrl } from '#lib/analytics/analytics.ts';
import { readWorkerVars } from './worker-vars.ts';

const root = (file: string) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');

/** The code's own part of a source file: Rust test modules cut off. */
const code = (file: string) => root(file).split('#[cfg(test)]')[0];

const SOURCES = [
	'rust/crates/elume-core/src/contract_source/rpcs.rs',
	'rust/crates/elume-core/src/contract_source/channels.rs',
	'rust/crates/elume-core/src/clear_signing/registry.rs',
	'rust/crates/elume-core/src/inspect/app_data.rs',
	'rust/crates/elume-core/src/lists/mod.rs',
	'rust/crates/elume-core/src/inspect/context.rs',
	'rust/crates/elume-core/src/inspect/identity.rs',
	'rust/crates/elume-core/src/profile/mod.rs',
	'rust/crates/elume-core/src/profile/answers.rs',
	'rust/crates/elume-core/src/lists/mod.rs',
	'rust/crates/elume-core/src/profile/mod.rs',
	'rust/crates/elume-core/src/profile/answers.rs',
	'src/lib/core/solc.ts',
	'src/lib/server/ai/provider.ts',
	'src/lib/server/ai/source/fetch.ts',
	'src/lib/server/alchemy.ts'
];

const listed = (host: string) =>
	HOSTS.some(
		(h) =>
			h.host === host ||
			(h.host.startsWith('*.') && host.endsWith(h.host.slice(1))) ||
			h.host.split(/[\s,()]+/).includes(host)
	);

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('HOSTS', () => {
	it('names every host the code contacts', () => {
		const named = new Set<string>();
		for (const file of SOURCES) {
			for (const m of code(file).matchAll(/https:\/\/([a-z0-9{}.-]+)/gi)) {
				const host = m[1].replace(/^\{[a-z_]+\}\./i, 'x.').toLowerCase();
				if (!/example|my\.node/.test(host)) named.add(host);
			}
		}
		expect(named.size).toBeGreaterThan(8);
		expect([...named].filter((h) => !listed(h))).toEqual([]);
	});

	it('names the analytics host the site loads (wrangler.jsonc), with each request it is sent', () => {
		const analytics = analyticsConfig(readWorkerVars(root('wrangler.jsonc')));
		expect(analytics).not.toBeNull();
		const host = new URL(analytics!.script).host;
		expect(listed(host)).toBe(true);
		const entry = HOSTS.find((h) => h.host === host)!;
		expect(entry.side).toBe('browser');
		const path = (url: string) => new URL(url).pathname.replace(analytics!.siteId, '<site>');
		for (const request of [
			`GET ${path(analytics!.script)}`,
			`GET ${path(trackingConfigUrl(analytics!))}`,
			`POST ${new URL(analytics!.script).pathname.replace(/\/script\.js$/, '/track')}`
		])
			expect(entry.sends).toContain(request);
		expect(entry.sends).toMatch(/never the request you paste, your addresses or the report/);
		expect(entry.when).toMatch(/^every page load on elume\.dev, before anything is pasted/);
	});

	it('says for each use who contacts the host, when, and exactly what is sent', () => {
		for (const h of HOSTS) {
			expect(h.sends.length, h.host).toBeGreaterThan(10);
			expect(h.purpose, h.host).toMatch(new RegExp(`Sent: ${escape(h.sends)}\\.$`));
			expect(['browser', 'server', 'both']).toContain(h.side);
			expect(h.when.length).toBeGreaterThan(5);
		}
		const first = (name: string) => HOSTS.find((h) => h.host.includes(name))!;
		expect(first('binaries.soliditylang.org').side).toBe('browser');
		expect(first('openrouter.ai').side).toBe('server');
		// Allowed for chain data, token data and logos; never for ERC-7730.
		expect(first('ethereum-data.getvela.app').purpose).toMatch(/never ERC-7730/);
		// Blockscout has two uses: an address profile for every address the gist
		// names, and sources when Sourcify has none.
		const blockscout = HOSTS.filter((h) => h.host.includes('Blockscout'))
			.map((h) => h.sends)
			.join(' ');
		expect(blockscout).toMatch(/\/api\/v2\/addresses\//);
		expect(blockscout).toMatch(/\/api\/v2\/smart-contracts\//);
		// Only elume's relay and your own RPC are sent the whole transaction.
		for (const h of HOSTS.filter((h) => /public/i.test(h.host))) {
			expect(h.sends).toMatch(/never the whole transaction/);
		}
	});

	it('builds every ethereum-data URL from the one constant, and names each use', () => {
		expect(chainDataUrl(1)).toBe(`${ETHEREUM_DATA}/chains/eip155-1.json`);
		expect(chainLogoUrl(8453)).toBe(`${ETHEREUM_DATA}/chainlogos/eip155-8453.png`);
		expect(tokenLogoUrl(1, '0xA0b8')).toBe(`${ETHEREUM_DATA}/assets/eip155-1/0xA0b8/logo.png`);
		expect(tokenInfoUrl(1, '0xA0b8')).toBe(`${ETHEREUM_DATA}/assets/eip155-1/0xA0b8/info.json`);
		expect(chainIndexUrl).toBe(`${ETHEREUM_DATA}/index/fuse-chains.json`);
		const uses = HOSTS.filter((h) => h.host === new URL(ETHEREUM_DATA).host);
		for (const p of [
			'/chains/eip155-',
			'/chainlogos/eip155-',
			'/logo.png',
			'/info.json',
			'/index/fuse-chains.json'
		]) {
			expect(
				uses.some((h) => h.purpose.includes(p) || h.sends.includes(p)),
				p
			).toBe(true);
		}
		expect(uses.find((h) => /logo/.test(h.purpose))?.side).toBe('browser');
		// The picker's list of every chain: the whole file, never what is typed.
		const index = uses.find((h) => h.id === 'ethereum-data-chain-index')!;
		expect(index.side).toBe('browser');
		expect(index.sends).toMatch(/^nothing about you or the request: the whole list file/);
		expect(index.sends).toMatch(
			/what you type in the picker is searched in the page and never sent/
		);
		expect(uses.every((h) => !/ERC-7730/.test(h.purpose) || /never ERC-7730/.test(h.purpose))).toBe(
			true
		);
	});

	it('no file in src/ writes the ethereum-data origin or its URL paths but hosts.ts (import the constant)', () => {
		const srcDir = new URL('../../', import.meta.url).pathname;
		const files: string[] = [];
		const walk = (dir: string) => {
			for (const name of readdirSync(dir)) {
				const full = path.join(dir, name);
				if (name === 'generated' || name === 'node_modules') continue;
				if (statSync(full).isDirectory()) walk(full);
				else if (/\.(ts|svelte|js)$/.test(name) && !/\.(spec|test|e2e)\.ts$/.test(name))
					files.push(full);
			}
		};
		walk(srcDir);
		const offenders = files.filter((file) => {
			if (file.endsWith(path.join('lib', 'hosts.ts'))) return false;
			const text = readFileSync(file, 'utf8');
			return (
				text.includes('ethereum-data.getvela.app') ||
				/\/chainlogos\/|\/assets\/eip155-|\/index\/fuse-/.test(text)
			);
		});
		expect(offenders.map((f) => path.relative(srcDir, f))).toEqual([]);
	});
});
