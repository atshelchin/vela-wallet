// The shell's list cache (the core's `Cached` effect): one copy a day per
// isolate, bounded; the last good copy when a refresh fails; and a list that
// never loaded is said so, never "on no list".
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	clearListCache,
	inspectOnServer,
	listCacheSize,
	LIST_LIMITS,
	type ListStore
} from './engine.ts';
import { timeoutFor } from '#lib/core/timeouts.ts';
import { RpcCache } from '#lib/core/batch.ts';
import { HttpCache } from './transport.ts';

/** Fresh per-isolate caches for each test: only the list cache is under test. */
const caches = () => ({ rpc: new RpcCache(), http: new HttpCache(), batchSupport: new Map() });

const SIGNER = '0x72b29e75ff34751c9c5e50e0090ef2065b2675e2';
const approve = JSON.stringify({
	method: 'eth_sendTransaction',
	params: [
		{
			from: SIGNER,
			to: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
			value: '0x0',
			data: `0x095ea7b300000000000000000000000000000000000000000000000000000000000a11ce${'f'.repeat(64)}`,
			chainId: '0x1'
		}
	]
});
const isList = (url: string) =>
	url.startsWith('https://raw.githubusercontent.com/') ||
	url.startsWith('https://tokens.uniswap.org');
const strings = (value: unknown): string[] =>
	typeof value === 'string'
		? [value]
		: Array.isArray(value)
			? value.flatMap(strings)
			: value && typeof value === 'object'
				? Object.values(value).flatMap(strings)
				: [];

/** Lists answer `body` (or fail); everything else fails, as offline. */
function network(lists: 'ok' | 'fail', cacheable = true) {
	const asked: string[] = [];
	const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
		const url = String(input instanceof Request ? input.url : input);
		asked.push(url);
		if (isList(url) && lists === 'ok') {
			return new Response(url.includes('tokens.uniswap.org') ? '{"tokens":[]}' : '[]', {
				headers: {
					'content-type': 'application/json',
					...(cacheable && { 'cache-control': 'public, max-age=300' })
				}
			});
		}
		throw new Error('offline');
	});
	return { fetch, lists: () => asked.filter(isList) };
}

afterEach(() => clearListCache());

describe('the list cache', () => {
	it('fetches each list file once, then serves the copy (the plain GET of the token list too)', async () => {
		let now = 1_800_000_000_000;
		const first = network('ok');
		await inspectOnServer(
			{ request: approve },
			{ fetch: first.fetch, now: () => now, caches: caches() }
		);
		expect(first.lists().length).toBeGreaterThan(20);
		expect(new Set(first.lists()).size).toBe(first.lists().length);
		// The context plan also GETs a couple of non-list files: only list files are kept a day.
		expect(listCacheSize().entries).toBeGreaterThanOrEqual(26);
		expect(listCacheSize().entries).toBeLessThanOrEqual(first.lists().length);
		now += 3600_000;
		const second = network('ok');
		const run = await inspectOnServer(
			{ request: approve },
			{ fetch: second.fetch, now: () => now, caches: caches() }
		);
		// Only the ERC-7730 registry's indexes (plain GETs, not list files) are asked again.
		expect(second.lists().filter((u) => !u.includes('clear-signing-erc7730-registry'))).toEqual([]);
		expect(run.calls.httpCached).toBeGreaterThan(20);
	}, 60_000);

	it('a new isolate takes the colo’s copy instead of fetching every list again', async () => {
		const now = 1_800_000_000_000;
		const colo = new Map<string, Response>();
		const listStore: ListStore = {
			match: async (url) => colo.get(url)?.clone(),
			put: async (url, response) => void colo.set(url, response)
		};
		const first = network('ok');
		await inspectOnServer(
			{ request: approve },
			{ fetch: first.fetch, now: () => now, caches: caches(), listStore }
		);
		expect(colo.size).toBeGreaterThanOrEqual(26);
		// A fresh isolate: its own copy is empty, the colo's is not.
		clearListCache();
		const second = network('ok');
		const run = await inspectOnServer(
			{ request: approve },
			{ fetch: second.fetch, now: () => now + 60_000, caches: caches(), listStore }
		);
		expect(second.lists().filter((u) => !u.includes('clear-signing-erc7730-registry'))).toEqual([]);
		expect(run.calls.httpCached).toBeGreaterThan(20);
		// A colo copy older than a day is not served as fresh: fetched again.
		clearListCache();
		const third = network('ok');
		await inspectOnServer(
			{ request: approve },
			{
				fetch: third.fetch,
				now: () => now + (LIST_LIMITS.maxAgeSecs + 60) * 1000,
				caches: caches(),
				listStore
			}
		);
		expect(third.lists().length).toBeGreaterThan(20);
	}, 60_000);

	it('serves the last good copy when a refresh fails', async () => {
		let now = 1_800_000_000_000;
		// Not cacheable by HTTP rules, so only the day's list copy holds them.
		await inspectOnServer(
			{ request: approve },
			{ fetch: network('ok', false).fetch, now: () => now, caches: caches() }
		);
		now += (LIST_LIMITS.maxAgeSecs + 60) * 1000;
		const failing = network('fail');
		const run = await inspectOnServer(
			{ request: approve },
			{ fetch: failing.fetch, now: () => now, caches: caches() }
		);
		expect(failing.lists().length).toBeGreaterThan(20);
		const text = strings(run.report).join('\n');
		// Every list was read from its kept copy: no list is reported unloaded for the
		// failed refresh (what remains is about this test's minimal bodies, not the network).
		const unloaded = text.split('\n').filter((l) => /could not be loaded/.test(l));
		expect(unloaded.join('\n')).not.toMatch(/offline/);
	}, 60_000);

	it('never reads a list that did not load as "on no list"', async () => {
		const run = await inspectOnServer(
			{ request: approve },
			{ fetch: network('fail').fetch, caches: caches() }
		);
		const text = strings(run.report).join('\n');
		expect(text).toMatch(/could not be loaded/);
		expect(text).not.toMatch(/not on any list|on no list/i);
	}, 60_000);

	it('is bounded in entries and bytes', () => {
		expect(LIST_LIMITS).toMatchObject({ entries: 64, bytes: 8 * 1024 * 1024, maxAgeSecs: 86_400 });
	});
});

describe('timeouts', () => {
	it('gives address profiles and GoPlus a short wait, everything else the default', () => {
		expect(
			timeoutFor(
				'https://eth.blockscout.com/api/v2/addresses/0x00000000000000000000000000000000000a11cE'
			)
		).toBe(5_000);
		expect(
			timeoutFor(
				'https://api.gopluslabs.io/api/v1/address_security/0xabababababababababababababababababababab?chain_id=1'
			)
		).toBe(5_000);
		expect(timeoutFor('https://tokens.uniswap.org')).toBe(20_000);
	});
});
