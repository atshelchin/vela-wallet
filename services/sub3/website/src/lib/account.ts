// What a user has of a product, for /account (INTERFACES.md §3.4): their membership, lifetime items and packs, the
// payments made for them, and what each item would do if they bought it now. Pure functions: the page supplies what
// it read (/v1/products, /v1/access?view=latest, /v1/orders).

import type { Access, Item, Order, Product } from './api';
import { decide, type Decision } from './checkout';

export interface Holding {
	product: Product;
	/** The membership, with its tier's item when the product still lists it. null: never subscribed. */
	membership: { item: Item | undefined; tier: string; active: boolean; end: number } | null;
	/** The lifetime items owned. */
	lifetime: Item[];
	/** Packs bought, per pack item, in the order the product lists them. */
	packs: { item: Item | undefined; key: string; packs: number; credits: bigint }[];
	/** The payments made for this user, newest first. */
	orders: Order[];
	/** Every payment counted, even those not loaded (`orders` holds the newest only). */
	paymentCount: number;
	/** What buying each item would be now: the items on sale, and an owned lifetime item even if it no longer is. */
	offers: { item: Item; decision: Decision }[];
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function holding(
	product: Product,
	access: Access | null,
	orders: Order[],
	user: string,
	paymentCount = orders.length
): Holding {
	const m = access?.membership ?? null;
	const membership = m
		? {
				item: product.items.find((i) => same(i.itemId, m.tierId)),
				tier: m.tier,
				active: m.active,
				end: m.end
			}
		: null;
	const owned = new Set(access?.lifetime ?? []);
	const lifetime = product.items.filter((i) => i.kind === 'lifetime' && owned.has(i.key));
	const byPack = new Map<string, { packs: number; credits: bigint }>();
	for (const o of orders) {
		if (o.kind !== 'pack') continue;
		const sum = byPack.get(o.item) ?? { packs: 0, credits: 0n };
		sum.packs += o.units;
		sum.credits += BigInt(o.credits);
		byPack.set(o.item, sum);
	}
	const position = (key: string) => {
		const i = product.items.findIndex((item) => item.key === key);
		return i < 0 ? product.items.length : i;
	};
	const packs = [...byPack]
		.sort(([a], [b]) => position(a) - position(b))
		.map(([key, sum]) => ({ item: product.items.find((i) => i.key === key), key, ...sum }));
	const offers = product.items
		.filter((i) => i.active || owned.has(i.key))
		.map((item) => ({ item, decision: decide(item, access, user || undefined, user) }));
	return {
		product,
		membership,
		lifetime,
		packs,
		orders: [...orders].sort((a, b) => b.paidAt - a.paidAt || b.blockNumber - a.blockNumber),
		paymentCount,
		offers
	};
}

/** Products in the order the page shows them: the one the link names first, then the newest bought first. */
export function ordered<T extends { product: Product }>(items: T[], first?: string): T[] {
	const wanted = (first ?? '').toLowerCase();
	const isFirst = (h: T) =>
		!!wanted &&
		(h.product.product.toLowerCase() === wanted || h.product.productId.toLowerCase() === wanted);
	return [...items.filter(isFirst), ...items.filter((h) => !isFirst(h)).reverse()];
}
