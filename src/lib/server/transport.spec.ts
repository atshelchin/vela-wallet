import { describe, expect, it } from 'vitest';
import { HTTP_CACHE_MAX_MS, HttpCache, Slots, freshFor } from './transport.ts';

const headers = (h: Record<string, string>) => new Headers(h);

describe('freshFor', () => {
	it('keeps an answer only as long as its own Cache-Control allows, at most 60 s', () => {
		expect(freshFor(headers({ 'cache-control': 'public, max-age=3600' }))).toBe(HTTP_CACHE_MAX_MS);
		expect(freshFor(headers({ 'cache-control': 'max-age=30' }))).toBe(30_000);
		expect(freshFor(headers({ 'cache-control': 'max-age=300', age: '290' }))).toBe(10_000);
		expect(freshFor(headers({ 'cache-control': 'max-age=300', age: '400' }))).toBe(0);
		expect(freshFor(headers({}))).toBe(0);
		expect(freshFor(headers({ 'cache-control': 'no-cache, max-age=60' }))).toBe(0);
		expect(freshFor(headers({ 'cache-control': 'no-store' }))).toBe(0);
		expect(freshFor(headers({ 'cache-control': 'private, max-age=60' }))).toBe(0);
		expect(freshFor(headers({ 'cache-control': 's-maxage=60' }))).toBe(0);
		expect(freshFor(headers({ 'cache-control': 'max-age=60', vary: '*' }))).toBe(0);
	});
});

describe('HttpCache', () => {
	it('serves a 200 until it expires, and nothing else', () => {
		let t = 0;
		const cache = new HttpCache(4, 1024, () => t);
		cache.put('https://a', { kind: 'Ok', status: 200, body: 'x' }, 1000);
		cache.put('https://b', { kind: 'Ok', status: 404, body: 'x' }, 1000);
		cache.put('https://c', { kind: 'Failed', reason: 'down' }, 1000);
		cache.put('https://d', { kind: 'Ok', status: 200, body: 'x' }, 0);
		expect(cache.get('https://a')).toEqual({ kind: 'Ok', status: 200, body: 'x' });
		expect(cache.get('https://b')).toBeUndefined();
		expect(cache.get('https://c')).toBeUndefined();
		expect(cache.get('https://d')).toBeUndefined();
		t = 1000;
		expect(cache.get('https://a')).toBeUndefined();
	});

	it('never keeps longer than 60 s, and stays within its bounds', () => {
		let t = 0;
		const cache = new HttpCache(2, 1024, () => t);
		cache.put('https://a', { kind: 'Ok', status: 200, body: 'x' }, 10 * 60_000);
		t = HTTP_CACHE_MAX_MS;
		expect(cache.get('https://a')).toBeUndefined();
		t = 0;
		for (const u of ['https://1', 'https://2', 'https://3']) {
			cache.put(u, { kind: 'Ok', status: 200, body: 'x' }, 1000);
		}
		expect(cache.get('https://1')).toBeUndefined();
		expect(cache.get('https://3')).toBeDefined();
		cache.put('https://big', { kind: 'Ok', status: 200, body: 'x'.repeat(600) }, 1000);
		expect(cache.get('https://big')).toBeUndefined();
	});
});

describe('Slots', () => {
	it('runs at most `size` at once, the rest in order, a freed slot handed on', async () => {
		const slots = new Slots(2);
		let running = 0;
		let most = 0;
		const order: number[] = [];
		const releases: (() => void)[] = [];
		const task = (n: number) =>
			slots.run(async () => {
				running++;
				most = Math.max(most, running);
				order.push(n);
				await new Promise<void>((done) => releases.push(done));
				running--;
				return n;
			});
		const all = Promise.all([1, 2, 3, 4, 5].map(task));
		for (let i = 0; i < 5; i++) {
			await new Promise((r) => setTimeout(r, 0));
			releases.shift()?.();
		}
		expect(await all).toEqual([1, 2, 3, 4, 5]);
		expect(most).toBe(2);
		expect(order).toEqual([1, 2, 3, 4, 5]);
		expect(slots.busy).toBe(0);
	});

	it('frees its slot when a task fails', async () => {
		const slots = new Slots(1);
		await expect(slots.run(() => Promise.reject(new Error('x')))).rejects.toThrow('x');
		expect(await slots.run(async () => 7)).toBe(7);
		expect(slots.busy).toBe(0);
	});
});
