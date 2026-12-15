/**
 * The display rate (spec 111 B5): only the currency's Chainlink feed on
 * Ethereum mainnet, as the core judges its round — null, never 1, when it
 * cannot price — plus the quote that refuses to be mislabelled.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const feed = vi.hoisted(() => ({
	rate: null as number | null,
	throws: false,
	asked: [] as string[]
}));
vi.mock('./chainlink-feeds', () => ({
	resolveDisplayRate: vi.fn(async (code: string) => {
		feed.asked.push(code);
		if (code === 'USD') return 1;
		if (feed.throws) throw new Error('rpc down');
		return feed.rate;
	})
}));

import { resolveQuote, resolveRate } from './currency-rate';
import { convertibleRate } from './fiat-rate-quote';

beforeEach(() => {
	feed.rate = null;
	feed.throws = false;
	feed.asked = [];
});

describe('resolveRate', () => {
	it('USD is 1', async () => {
		expect(await resolveRate('USD')).toBe(1);
	});
	it('a currency with a fresh feed round is its rate', async () => {
		feed.rate = 0.92;
		expect(await resolveRate('EUR')).toBe(0.92);
		expect(feed.asked).toEqual(['EUR']);
	});
	it('no feed, a stale round or a failed read → null, never 1', async () => {
		expect(await resolveRate('VND')).toBeNull();
		feed.throws = true;
		expect(await resolveRate('EUR')).toBeNull();
		feed.throws = false;
		feed.rate = 0;
		expect(await resolveRate('EUR')).toBeNull();
		feed.rate = Number.NaN;
		expect(await resolveRate('EUR')).toBeNull();
	});
});

describe('resolveQuote + convertibleRate', () => {
	it('a quote carries its currency; conversion refuses unknown, invalid, mislabelled', async () => {
		feed.rate = 1350;
		const quote = await resolveQuote('KRW');
		expect(quote).toEqual({ code: 'KRW', rate: 1350 });
		expect(convertibleRate(quote, 'KRW')).toBe(1350);
		expect(convertibleRate(quote, 'CNY')).toBeNull();
		expect(convertibleRate(null, 'KRW')).toBeNull();
		expect(convertibleRate({ code: 'KRW', rate: 0 }, 'KRW')).toBeNull();
		expect(convertibleRate({ code: 'KRW', rate: NaN }, 'KRW')).toBeNull();
		feed.rate = null;
		expect(await resolveQuote('KRW')).toBeNull();
	});
});
