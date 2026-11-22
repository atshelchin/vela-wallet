// What the hosted checkout does for an item and a user (INTERFACES.md §3.3), and the call that pays for it.
// Pure functions: the page supplies the chain state it read (/v1/access?view=latest).

import type { Address, Hex } from 'viem';
import type { Access, Item } from './api';
import { encode } from './contract';
import { billedMonths, MAX_UNITS, type Kind } from './format';
import { number, t } from './i18n/index';

export type Action = 'purchase' | 'renewal' | 'upgrade';

export type Decision =
	| { action: Action }
	/** Another tier is running and this one is not an upgrade the payer may make: wait until it ends. */
	| { blocked: 'switch-later'; until: number; higher: boolean }
	| { blocked: 'owned' }
	| { blocked: 'inactive' };

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * The action for `item` given the beneficiary's access. `payer` is the connected wallet (undefined before connecting):
 * an upgrade is offered only when the payer is the beneficiary and the item's level is strictly higher.
 */
export function decide(
	item: Item,
	access: Access | null,
	payer: string | undefined,
	beneficiary: string
): Decision {
	if (item.kind === 'lifetime' && access?.lifetime.includes(item.key)) return { blocked: 'owned' };
	if (!item.active) return { blocked: 'inactive' };
	if (item.kind !== 'tier') return { action: 'purchase' };
	const m = access?.membership;
	if (!m || !m.active) return { action: 'purchase' };
	if (same(m.tierId, item.itemId)) return { action: 'renewal' };
	const higher = item.level > m.level;
	if (higher && same(payer, beneficiary)) return { action: 'upgrade' };
	return { blocked: 'switch-later', until: m.end, higher };
}

/** The `units` link parameter: months (tier) or packs (pack), 1–120; lifetime ignores it. null: not given. */
export function parseUnits(value: string | null, kind: Kind): number | null {
	if (kind === 'lifetime') return 1;
	if (value === null || value === '') return null;
	const n = Number(value);
	if (!Number.isInteger(n) || n < 1 || n > MAX_UNITS)
		throw new Error(t('errors.unitsInvalid', { max: number(MAX_UNITS) }));
	return n;
}

export interface PaymentCall {
	data: Hex;
	total: bigint;
}

/** The contract call for `action`, with the terms shown to the user as expected* arguments. */
export function paymentCall(options: {
	action: Action;
	item: Item;
	productId: Hex;
	units: number;
	beneficiary: Address;
	orderId: Hex;
	/** Upgrade only: the membership revision the user saw. */
	revision?: number;
}): PaymentCall {
	const { action, item, productId, beneficiary, orderId } = options;
	const units = item.kind === 'lifetime' ? 1 : options.units;
	const price = BigInt(item.priceUnits);
	const total = price * BigInt(item.kind === 'tier' ? billedMonths(units) : units);
	let data: Hex;
	if (item.kind === 'tier' && action === 'upgrade') {
		if (options.revision === undefined) throw new Error('An upgrade needs the current revision.');
		data = encode('upgrade', [productId, item.itemId, units, options.revision, price, orderId]);
	} else if (item.kind === 'tier') {
		data = encode('subscribe', [productId, item.itemId, units, beneficiary, price, orderId]);
	} else if (item.kind === 'lifetime') {
		data = encode('buyLifetime', [productId, item.itemId, beneficiary, price, orderId]);
	} else {
		data = encode('buyPack', [
			productId,
			item.itemId,
			units,
			beneficiary,
			price,
			BigInt(item.credits),
			orderId
		]);
	}
	return { data, total };
}

/** The result handed back to the site (§3.3). Only a hint to refresh: sites verify it with the API. */
export interface CheckoutResult {
	type: Kind;
	action: Action;
	product: string;
	productId: Hex;
	item: string;
	itemId: Hex;
	user: string;
	payer: string;
	orderId: Hex;
	units: number;
	txHash: Hex | null;
	chainId: number;
	contract: Hex;
}

/** Whether a host is the verified domain or a subdomain of it (§3.2). */
export function hostMatches(host: string, domain: string): boolean {
	const h = host.toLowerCase().replace(/\.$/, '');
	const d = domain.toLowerCase().replace(/\.$/, '');
	return !!d && (h === d || h.endsWith(`.${d}`));
}
