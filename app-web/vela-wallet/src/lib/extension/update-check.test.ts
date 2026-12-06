/**
 * Spec 111 D8: the self-distributed extension says when Vela published a
 * newer version — read from getvela.app's extension feed, never installed,
 * silent when the feed is. Every `fetch` here is a stand-in; nothing leaves
 * this machine.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	CHECK_EVERY_MS,
	CHECKED_KEY,
	DISMISSED_KEY,
	RELEASE_FEED_URL,
	checkForUpdate,
	dismissUpdate,
	downloadPage,
	isNewer
} from './update-check';

function memory(): Storage & { map: Map<string, string> } {
	const map = new Map<string, string>();
	return {
		map,
		get length() {
			return map.size;
		},
		clear: () => map.clear(),
		key: (i: number) => [...map.keys()][i] ?? null,
		getItem: (k: string) => map.get(k) ?? null,
		setItem: (k: string, v: string) => void map.set(k, v),
		removeItem: (k: string) => void map.delete(k)
	};
}

const feed = (body: unknown, status = 200) =>
	vi.fn(
		async () =>
			new Response(JSON.stringify(body), {
				status,
				headers: { 'content-type': 'application/json' }
			})
	) as unknown as typeof fetch & ReturnType<typeof vi.fn>;

const LATEST = {
	version: '0.9.12',
	tag: 'v0.9.12',
	download: 'https://getvela.app/download/extension',
	page: 'https://getvela.app/get-started#extension'
};

describe('isNewer', () => {
	it('compares x.y.z numerically', () => {
		expect(isNewer('0.9.12', '0.9.11')).toBe(true);
		expect(isNewer('0.10.0', '0.9.99')).toBe(true);
		expect(isNewer('1.0.0', '0.99.99')).toBe(true);
		expect(isNewer('0.9.11', '0.9.11')).toBe(false);
		expect(isNewer('0.9.10', '0.9.11')).toBe(false);
	});

	it('anything not x.y.z is never newer', () => {
		expect(isNewer('1.0', '0.9.11')).toBe(false);
		expect(isNewer('v1.0.0', '0.9.11')).toBe(false);
		expect(isNewer('1.0.0-beta', '0.9.11')).toBe(false);
	});
});

describe('checkForUpdate', () => {
	it('a newer release: current vs latest, read from the extension’s own feed', async () => {
		const fetch = feed(LATEST);
		const storage = memory();
		const offer = await checkForUpdate({ fetch, current: '0.9.11', now: () => 1_000, storage });
		expect(offer).toEqual({ current: '0.9.11', latest: '0.9.12' });
		expect(fetch).toHaveBeenCalledTimes(1);
		const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
		expect(url).toBe(RELEASE_FEED_URL);
		// A plain read: no body, no credentials, nothing that identifies anyone.
		expect(init.method).toBe('GET');
		expect(init.body).toBeUndefined();
		expect(init.credentials).toBe('omit');
	});

	it('up to date, or the release older: nothing to say', async () => {
		for (const current of ['0.9.12', '0.9.13']) {
			const offer = await checkForUpdate({
				fetch: feed(LATEST),
				current,
				now: () => 1,
				storage: memory()
			});
			expect(offer, current).toBeNull();
		}
	});

	it('silent when the feed is: down, refusing, malformed, unreachable', async () => {
		const failing: (typeof fetch)[] = [
			feed({ error: 'extension release unknown' }, 503),
			feed({ version: 'latest' }),
			feed(['0.9.12']),
			vi.fn(async () => new Response('<html>', { status: 200 })) as unknown as typeof fetch,
			vi.fn(async () => {
				throw new TypeError('Failed to fetch');
			}) as unknown as typeof fetch
		];
		for (const fetch of failing) {
			const offer = await checkForUpdate({
				fetch,
				current: '0.9.11',
				now: () => 1,
				storage: memory()
			});
			expect(offer).toBeNull();
		}
	});

	it('asks at most once per interval, from the kept answer in between', async () => {
		const fetch = feed(LATEST);
		const storage = memory();
		let now = 10_000;
		const ask = () => checkForUpdate({ fetch, current: '0.9.11', now: () => now, storage });
		expect(await ask()).not.toBeNull();
		now += CHECK_EVERY_MS - 1;
		expect(await ask()).not.toBeNull();
		expect(fetch).toHaveBeenCalledTimes(1);
		now += 2;
		await ask();
		expect(fetch).toHaveBeenCalledTimes(2);
		expect(JSON.parse(storage.map.get(CHECKED_KEY)!)).toEqual({ at: now, latest: '0.9.12' });
	});

	it('"Later" hides that version — a newer one is offered again', async () => {
		const storage = memory();
		dismissUpdate(storage, '0.9.12');
		expect(storage.map.get(DISMISSED_KEY)).toBe('0.9.12');
		expect(
			await checkForUpdate({ fetch: feed(LATEST), current: '0.9.11', now: () => 1, storage })
		).toBeNull();
		storage.map.delete(CHECKED_KEY);
		expect(
			await checkForUpdate({
				fetch: feed({ ...LATEST, version: '0.9.13' }),
				current: '0.9.11',
				now: () => 1,
				storage
			})
		).toEqual({ current: '0.9.11', latest: '0.9.13' });
	});

	it('a denied storage still answers, and never throws', async () => {
		const denied = {
			getItem: () => {
				throw new Error('denied');
			},
			setItem: () => {
				throw new Error('denied');
			}
		};
		expect(
			await checkForUpdate({
				fetch: feed(LATEST),
				current: '0.9.11',
				now: () => 1,
				storage: denied
			})
		).toEqual({ current: '0.9.11', latest: '0.9.12' });
		expect(
			await checkForUpdate({ fetch: feed(LATEST), current: 'dev', now: () => 1, storage: null })
		).toBeNull();
	});
});

describe('the link it draws', () => {
	it('is this build’s own constant on getvela.app, per locale — never a URL from the feed', () => {
		expect(downloadPage('en')).toBe('https://getvela.app/get-started#extension');
		expect(downloadPage('zh')).toBe('https://getvela.app/zh/get-started#extension');
	});
});
