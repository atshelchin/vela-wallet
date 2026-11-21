// Dollar prices are computed here, never by the UI: price per credit of the
// cheapest pack × each action's credit cost, exact.
import { describe, expect, it } from 'vitest';
import { dollars, microDollars, usdPrices } from './prices.ts';
import type { Item } from './sub3.ts';

const pack = (key: string, price: string, credits: string, active = true): Item => ({
	key,
	kind: 'pack',
	name: `${credits} credits`,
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
	it('$2 for 100 credits: inspect $0.02, explain $0.04, both $0.06 (never the pack price)', () => {
		expect(usdPrices([tier, pack('credits', '2.00', '100')])).toEqual({
			usd: { inspect: '0.02', explain: '0.04', inspectExplain: '0.06' },
			pack: { item: 'credits', price: '2.00', credits: '100' },
			subscription: {
				item: 'pro',
				price: '9.00',
				period: 'month',
				allowance: { explain: 300, inspect: 1000 }
			}
		});
	});

	it('takes the cheapest active pack per credit, and ignores unusable ones', () => {
		const items = [
			pack('small', '2.00', '100'),
			pack('big', '15.00', '1000'), // $0.015 a credit
			pack('off', '0.10', '1000', false),
			pack('bad', 'free', '1000'),
			pack('none', '1.00', '0')
		];
		expect(usdPrices(items)).toMatchObject({
			usd: { inspect: '0.015', explain: '0.03', inspectExplain: '0.045' },
			pack: { item: 'big' }
		});
	});

	it('has no dollar prices without a usable pack, and no subscription without a tier', () => {
		expect(usdPrices([tier])).toMatchObject({
			usd: null,
			pack: null,
			subscription: { item: 'pro' }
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
