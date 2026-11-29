/**
 * Spec 110 D3: the "other host" a failed try is measured against is one the
 * wallet already talks to — the web wallet's own origin; in the Chrome
 * extension, whose origin is its package on this disk, the networks it
 * already reads. No new host, no new permission.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const pool = vi.hoisted(() => ({ calls: [] as unknown[][], answer: '0x10' as unknown }));
vi.mock('#lib/services/rpc-pool.ts', () => ({
	poolRpcCall: (...args: unknown[]) => {
		pool.calls.push(args);
		return pool.answer instanceof Error
			? Promise.reject(pool.answer)
			: Promise.resolve({ result: pool.answer });
	}
}));

import { probeOtherHost } from './signthis-recovery.svelte';

let fetched: { url: string; init?: RequestInit }[] = [];

beforeEach(() => {
	fetched = [];
	pool.calls = [];
	pool.answer = '0x10';
});

afterEach(() => vi.unstubAllGlobals());

function web(status: number | 'down') {
	vi.stubGlobal('location', { protocol: 'https:', origin: 'https://wallet.getvela.app' });
	vi.stubGlobal('fetch', async (input: URL | string, init?: RequestInit) => {
		fetched.push({ url: String(input), init });
		if (status === 'down') throw new TypeError('Failed to fetch');
		return new Response('User-agent: *', { status });
	});
}

describe('the other host (D3)', () => {
	it('the web wallet asks its own origin, uncached and without credentials', async () => {
		web(200);
		expect(await probeOtherHost()).toBe(true);
		expect(fetched).toHaveLength(1);
		expect(fetched[0].url).toBe('https://wallet.getvela.app/robots.txt');
		expect(fetched[0].init?.cache).toBe('no-store');
		expect(fetched[0].init?.credentials).toBe('omit');
		expect(pool.calls).toHaveLength(0);
	});

	it('its own origin not answering: no other host', async () => {
		web('down');
		expect(await probeOtherHost()).toBe(false);
		web(503);
		expect(await probeOtherHost()).toBe(false);
	});

	it('the Chrome extension asks a network it already reads, and fetches nothing new', async () => {
		vi.stubGlobal('location', {
			protocol: 'chrome-extension:',
			origin: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop'
		});
		vi.stubGlobal('fetch', async (input: URL | string) => {
			fetched.push({ url: String(input) });
			return new Response('', { status: 200 });
		});
		expect(await probeOtherHost()).toBe(true);
		expect(pool.calls).toEqual([['eth_blockNumber', [], 1]]);
		expect(fetched).toHaveLength(0);
		pool.answer = new Error('All RPC endpoints failed');
		expect(await probeOtherHost()).toBe(false);
	});

	it('a probe that never ends is no other host, by its deadline', async () => {
		vi.useFakeTimers();
		try {
			vi.stubGlobal('location', { protocol: 'https:', origin: 'https://wallet.getvela.app' });
			vi.stubGlobal(
				'fetch',
				(_input: URL | string, init?: RequestInit) =>
					new Promise((_resolve, reject) => {
						init?.signal?.addEventListener('abort', () =>
							reject(new DOMException('', 'AbortError'))
						);
					})
			);
			const probe = probeOtherHost(8_000);
			await vi.advanceTimersByTimeAsync(8_000);
			expect(await probe).toBe(false);
		} finally {
			vi.useRealTimers();
		}
	});
});
