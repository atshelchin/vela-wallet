import { describe, expect, test } from 'vitest';
import type { Hex } from 'viem';
import type { Access, Item, Order, Product } from './api';
import { holding, ordered } from './account';
import { itemIdOf } from './format';

const user = '0x1111111111111111111111111111111111111111';

const item = (key: string, kind: Item['kind'], level = 0, extra: Partial<Item> = {}): Item => ({
	key,
	itemId: itemIdOf(key),
	kind,
	name: key[0].toUpperCase() + key.slice(1),
	active: true,
	level,
	price: '',
	priceUnits: '5000000',
	credits: kind === 'pack' ? '1000' : '0',
	...extra
});
const pro = item('pro', 'tier', 1);
const max = item('max', 'tier', 2);
const forever = item('forever', 'lifetime');
const old = item('old', 'lifetime', 0, { active: false });
const credits = item('credits', 'pack');
const extra = item('extra', 'pack');

const product = (key: string, items: Item[] = [pro, max, forever, old, credits, extra]): Product =>
	({
		product: `acme/${key}`,
		productId: `0x${key.padEnd(64, '0').slice(0, 64)}` as Hex,
		key,
		name: key,
		items
	}) as unknown as Product;

const access = (tier?: Item, active = true, lifetime: string[] = []): Access =>
	({
		lifetime,
		membership: tier && {
			active,
			tier: tier.key,
			tierId: tier.itemId,
			level: tier.level,
			start: 1,
			end: 2_000_000_000,
			generation: '1',
			revision: '1',
			cycle: null
		}
	}) as unknown as Access;

let paid = 0;
const order = (it: Item, units = 1, credits = '0'): Order =>
	({
		item: it.key,
		kind: it.kind,
		units,
		credits,
		paidAt: ++paid,
		blockNumber: paid
	}) as unknown as Order;

describe('holding', () => {
	test('a membership, with its item, and what each item would do now', () => {
		const h = holding(product('app'), access(pro), [order(pro)], user);
		expect(h.membership).toEqual({ item: pro, tier: 'pro', active: true, end: 2_000_000_000 });
		const actions = Object.fromEntries(h.offers.map((o) => [o.item.key, o.decision]));
		expect(actions.pro).toEqual({ action: 'renewal' });
		expect(actions.max).toEqual({ action: 'upgrade' });
		expect(actions.forever).toEqual({ action: 'purchase' });
		expect(actions.credits).toEqual({ action: 'purchase' });
		// Not on sale and not owned: not offered.
		expect(actions.old).toBeUndefined();
	});

	test('an ended membership is kept, and any tier can be bought again', () => {
		const h = holding(product('app'), access(max, false), [], user);
		expect(h.membership?.active).toBe(false);
		expect(h.offers.find((o) => o.item.key === 'pro')?.decision).toEqual({ action: 'purchase' });
	});

	test('a tier the product no longer lists still shows by its key', () => {
		const h = holding(product('app', [forever]), access(pro), [], user);
		expect(h.membership).toMatchObject({ item: undefined, tier: 'pro' });
	});

	test('lifetime items owned, even one no longer on sale', () => {
		const h = holding(product('app'), access(undefined, false, ['forever', 'old']), [], user);
		expect(h.lifetime.map((i) => i.key)).toEqual(['forever', 'old']);
		const owned = h.offers.filter((o) => 'blocked' in o.decision && o.decision.blocked === 'owned');
		expect(owned.map((o) => o.item.key)).toEqual(['forever', 'old']);
	});

	test('packs summed per item, in the product’s order', () => {
		const orders = [
			order(extra, 1, '1000'),
			order(credits, 3, '3000'),
			order(credits, 2, '2000'),
			order(pro)
		];
		const h = holding(product('app'), null, orders, user);
		expect(h.packs).toEqual([
			{ item: credits, key: 'credits', packs: 5, credits: 5000n },
			{ item: extra, key: 'extra', packs: 1, credits: 1000n }
		]);
	});

	test('payments newest first, and the count of all of them', () => {
		const orders = [order(pro), order(credits, 1, '1000'), order(forever)];
		const h = holding(product('app'), null, orders, user, 120);
		expect(h.orders.map((o) => o.item)).toEqual(['forever', 'credits', 'pro']);
		expect(h.paymentCount).toBe(120);
	});

	test('before a wallet is connected: every item on sale is a purchase', () => {
		const h = holding(product('app'), null, [], '');
		expect(h.membership).toBeNull();
		expect(h.offers.every((o) => 'action' in o.decision && o.decision.action === 'purchase')).toBe(
			true
		);
	});
});

describe('ordered', () => {
	const list = ['one', 'two', 'three'].map((k) => ({ product: product(k) }));
	test('newest bought first', () => {
		expect(ordered(list).map((h) => h.product.key)).toEqual(['three', 'two', 'one']);
	});
	test('the product the link names first, by key or id', () => {
		expect(ordered(list, 'ACME/two').map((h) => h.product.key)).toEqual(['two', 'three', 'one']);
		expect(ordered(list, list[0].product.productId).map((h) => h.product.key)).toEqual([
			'one',
			'three',
			'two'
		]);
	});
});
