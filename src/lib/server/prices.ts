/**
 * Dollar prices for the UI and agents, so nobody derives them: the cheapest
 * active pack's price per credit × each action's credit cost, from sub3's
 * product (its display price is always dollars). Exact integer arithmetic in
 * micro-dollars; decimal strings out ("0.04"). Null where the product says
 * nothing usable: the UI then shows no price.
 */
import { ALLOWANCE, PRICES, allowanceFor } from './pricing.ts';
import type { Item } from './sub3.ts';

const MICRO = 1_000_000n;

/** "2.00" → 2_000_000 micro-dollars; null for anything that is not a plain dollar amount. */
export function microDollars(price: string): bigint | null {
	const m = /^(\d+)(?:\.(\d{1,6}))?$/.exec(price.trim());
	if (!m) return null;
	return BigInt(m[1]) * MICRO + BigInt((m[2] ?? '').padEnd(6, '0') || '0');
}

/** 40_000 → "0.04": at least two decimals, at most six, no trailing zeros beyond two. */
export function dollars(micro: bigint): string {
	const whole = micro / MICRO;
	const frac = (micro % MICRO).toString().padStart(6, '0').replace(/0+$/, '').padEnd(2, '0');
	return `${whole}.${frac}`;
}

export interface UsdPrices {
	/** Per action, from the cheapest pack's price per credit; null without a usable pack. */
	usd: { inspect: string; explain: string; inspectExplain: string } | null;
	/** That pack, for the copy ("$2 for 100 credits"). */
	pack: { item: string; price: string; credits: string } | null;
	/** The lowest tier and what a cycle includes. */
	subscription: {
		item: string;
		price: string;
		period: 'month';
		allowance: { explain: number; inspect: number };
	} | null;
}

export const NO_PRICES: UsdPrices = { usd: null, pack: null, subscription: null };

export function usdPrices(items: readonly Item[]): UsdPrices {
	const packs = items
		.filter((i) => i.active && i.kind === 'pack' && /^[1-9]\d*$/.test(i.credits))
		.map((i) => ({ item: i, micro: microDollars(i.price), credits: BigInt(i.credits) }))
		.filter((p): p is typeof p & { micro: bigint } => p.micro !== null && p.micro > 0n);
	// Cheapest per credit: a.micro / a.credits < b.micro / b.credits, compared without division.
	const cheapest = packs.reduce<(typeof packs)[number] | null>(
		(best, p) => (!best || p.micro * best.credits < best.micro * p.credits ? p : best),
		null
	);
	const cost = (credits: number) => {
		if (!cheapest) return '';
		const numerator = cheapest.micro * BigInt(credits);
		// Rounded half up to the micro-dollar (exact for any pack priced in whole cents per credit).
		return dollars((numerator * 2n + cheapest.credits) / (cheapest.credits * 2n));
	};
	const tier = items
		.filter((i) => i.active && i.kind === 'tier' && i.level >= 1 && microDollars(i.price) !== null)
		.sort((a, b) => a.level - b.level)[0];
	const allowance = tier ? allowanceFor(tier.level) : null;
	return {
		usd: cheapest
			? {
					inspect: cost(PRICES.inspect),
					explain: cost(PRICES.explain),
					inspectExplain: cost(PRICES.inspectExplain)
				}
			: null,
		pack: cheapest
			? { item: cheapest.item.key, price: cheapest.item.price, credits: cheapest.item.credits }
			: null,
		subscription:
			tier && allowance
				? {
						item: tier.key,
						price: tier.price,
						period: 'month',
						allowance: {
							explain: allowance.explain ?? ALLOWANCE.explain,
							inspect: allowance.inspect ?? ALLOWANCE.inspect
						}
					}
				: null
	};
}
