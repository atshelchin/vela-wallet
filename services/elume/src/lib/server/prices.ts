/**
 * Dollar figures for the UI and agents, so nobody derives them: what one point
 * costs in the cheapest active pack and in the lowest plan, from sub3's product
 * (its display price is always dollars) and pricing.ts. Exact integer
 * arithmetic in micro-dollars; decimal strings out ("0.02"). Null where the
 * product says nothing usable: the UI then shows no dollar figure.
 */
import { POINTS_PER_REQUEST, planPointsFor } from './pricing.ts';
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
	/**
	 * Dollars per point: in the cheapest pack, and in the lowest plan (its price
	 * ÷ its points per cycle, all of them used); null without either.
	 */
	usd: { pack: string | null; plan: string | null } | null;
	/** That pack, for the copy ("$2 for 100 points"). */
	pack: { item: string; price: string; points: string } | null;
	/** The lowest plan and how many points a cycle gives. */
	subscription: { item: string; price: string; period: 'month'; points: number } | null;
}

export const NO_PRICES: UsdPrices = { usd: null, pack: null, subscription: null };

/** `micro` ÷ `units`, rounded half up to the micro-dollar. */
const per = (micro: bigint, units: bigint) => dollars((micro * 2n + units) / (units * 2n));

export function usdPrices(items: readonly Item[]): UsdPrices {
	const packs = items
		.filter((i) => i.active && i.kind === 'pack' && /^[1-9]\d*$/.test(i.credits))
		.map((i) => ({ item: i, micro: microDollars(i.price), points: BigInt(i.credits) }))
		.filter((p): p is typeof p & { micro: bigint } => p.micro !== null && p.micro > 0n);
	// Cheapest per point: a.micro / a.points < b.micro / b.points, compared without division.
	const cheapest = packs.reduce<(typeof packs)[number] | null>(
		(best, p) => (!best || p.micro * best.points < best.micro * p.points ? p : best),
		null
	);
	const tier = items
		.filter((i) => i.active && i.kind === 'tier' && i.level >= 1 && microDollars(i.price) !== null)
		.sort((a, b) => a.level - b.level)[0];
	const planPoints = tier ? planPointsFor(tier.level) : 0;
	const unit = BigInt(POINTS_PER_REQUEST);
	const packUsd = cheapest ? per(cheapest.micro * unit, cheapest.points) : null;
	const planUsd =
		tier && planPoints > 0 ? per(microDollars(tier.price)! * unit, BigInt(planPoints)) : null;
	return {
		usd: packUsd || planUsd ? { pack: packUsd, plan: planUsd } : null,
		pack: cheapest
			? { item: cheapest.item.key, price: cheapest.item.price, points: cheapest.item.credits }
			: null,
		subscription:
			tier && planPoints > 0
				? { item: tier.key, price: tier.price, period: 'month', points: planPoints }
				: null
	};
}
