// Dollar figures are computed here, never by the UI: what one point costs in
// the cheapest pack and in the plan, exact.
import { describe, expect, it } from 'vitest';
import { dollars, microDollars, usdPrices } from './prices.ts';
import type { Item } from './sub3.ts';

const pack = (key: string, price: string, credits: string, active = true): Item => ({
	key,
	kind: 'pack',
	name: `${credits} points`,
	active,
	level: 0,
	price,
	credits
});
const tier: Item = {
	key: 'pro',
	kind: 'tier',
	name: 'Pro',
	active: true,
	level: 1,
	price: '9.00',
	credits: '0'
};

describe('usdPrices', () => {
	it('$2 for 100 points: $0.02 a point; Pro $9 for 300 points: $0.03 a point', () => {
		expect(usdPrices([tier, pack('credits', '2.00', '100')])).toEqual({
			usd: { pack: '0.02', plan: '0.03' },
			pack: { item: 'credits', price: '2.00', points: '100' },
			subscription: { item: 'pro', price: '9.00', period: 'month', points: 300 }
		});
	});

	it('takes the cheapest active pack per point, and ignores unusable ones', () => {
		const items = [
			pack('small', '2.00', '100'),
			pack('big', '15.00', '1000'), // $0.015 a point
			pack('off', '0.10', '1000', false),
			pack('bad', 'free', '1000'),
			pack('none', '1.00', '0')
		];
		expect(usdPrices(items)).toMatchObject({
			usd: { pack: '0.015', plan: null },
			pack: { item: 'big' }
		});
	});

	it('has a plan figure without a pack, and nothing without either', () => {
		expect(usdPrices([tier])).toMatchObject({
			usd: { pack: null, plan: '0.03' },
			pack: null,
			subscription: { item: 'pro', points: 300 }
		});
		expect(usdPrices([])).toEqual({ usd: null, pack: null, subscription: null });
	});

	it('parses and prints dollars exactly', () => {
		expect(microDollars('2.00')).toBe(2_000_000n);
		expect(microDollars('0.5')).toBe(500_000n);
		expect(microDollars('1.2345678')).toBeNull();
		expect(dollars(40_000n)).toBe('0.04');
		expect(dollars(1_500_000n)).toBe('1.50');
		expect(dollars(15_000n)).toBe('0.015');
	});
});
