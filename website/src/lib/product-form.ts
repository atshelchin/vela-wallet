// Drafts of merchants, products and items in the dashboard, checked against the contract's rules before the wallet
// is asked (Sub3Checkout._checkKey, _setItem).

import type { ItemInput, ItemRecord } from './contract';
import {
	byteLength,
	isAddress,
	isValidHandle,
	isValidKey,
	KIND_NAME,
	KIND_VALUE,
	MAX_ITEMS,
	MAX_NAME_BYTES,
	MAX_URL_BYTES,
	minPrice,
	parseUsd,
	slugKey,
	usd,
	ZERO_ADDRESS,
	type Kind
} from './format';

export interface ItemDraft {
	kind: Kind;
	key: string;
	name: string;
	level: string;
	price: string;
	credits: string;
	active: boolean;
}

export function newItem(kind: Kind = 'tier', level = 1): ItemDraft {
	return {
		kind,
		key: '',
		name: '',
		level: kind === 'tier' ? String(level) : '0',
		price: '',
		credits: kind === 'pack' ? '1000' : '0',
		active: true
	};
}

/** `decimals`: the token's (Network.decimals). */
export function draftFromItem(item: ItemRecord, decimals: number): ItemDraft {
	return {
		kind: KIND_NAME[item.kind] as Kind,
		key: item.key,
		name: item.name,
		level: String(item.level),
		price: usd(item.price, decimals),
		credits: item.credits.toString(),
		active: item.active
	};
}

/** The item's key: as typed, or derived from its name. */
export const draftKey = (d: ItemDraft) => d.key.trim() || slugKey(d.name);

const MAX_U96 = 2n ** 96n;

/** The ItemInput struct for setItem / createProduct. Assumes itemIssues(d) is empty. */
export function itemInput(d: ItemDraft, decimals: number): ItemInput {
	return {
		kind: KIND_VALUE[d.kind],
		level: d.kind === 'tier' ? Number(d.level) : 0,
		price: parseUsd(d.price, decimals) ?? 0n,
		credits: d.kind === 'pack' ? BigInt(d.credits) : 0n,
		active: d.active,
		key: draftKey(d),
		name: d.name.trim()
	};
}

export function itemIssues(
	d: ItemDraft,
	decimals: number,
	label = d.name.trim() || 'Item'
): string[] {
	const issues: string[] = [];
	const key = draftKey(d);
	const name = d.name.trim();
	if (!name || byteLength(name) > MAX_NAME_BYTES)
		issues.push(`${label}: enter a name of 1–64 bytes.`);
	if (!isValidKey(key))
		issues.push(
			`${label}: the key must be 1–32 lowercase letters, digits or hyphens, not starting or ending with a hyphen.`
		);
	const price = parseUsd(d.price, decimals);
	if (price === null || price < minPrice(decimals) || price >= MAX_U96)
		issues.push(`${label}: enter a price of at least $0.10.`);
	if (d.kind === 'tier') {
		const level = Number(d.level);
		if (!Number.isInteger(level) || level < 1 || level > 65535)
			issues.push(`${label}: the level must be a whole number from 1 to 65535.`);
	}
	if (
		d.kind === 'pack' &&
		!(/^\d{1,29}$/.test(d.credits) && BigInt(d.credits) > 0n && BigInt(d.credits) < MAX_U96)
	)
		issues.push(`${label}: credits per pack must be a positive whole number.`);
	return issues;
}

export interface ProductDraft {
	key: string;
	name: string;
	items: ItemDraft[];
}

export const productKey = (p: ProductDraft) => p.key.trim() || slugKey(p.name);

export function productIssues(p: ProductDraft, decimals: number): string[] {
	const issues: string[] = [];
	const name = p.name.trim();
	if (!name || byteLength(name) > MAX_NAME_BYTES)
		issues.push('Enter a product name of 1–64 bytes.');
	if (!isValidKey(productKey(p)))
		issues.push(
			'The product key must be 1–32 lowercase letters, digits or hyphens, not starting or ending with a hyphen.'
		);
	if (p.items.length > MAX_ITEMS) issues.push('A product can have at most 32 items.');
	p.items.forEach((d, i) =>
		issues.push(...itemIssues(d, decimals, d.name.trim() || `Item ${i + 1}`))
	);
	const keys = p.items.map(draftKey);
	if (new Set(keys).size !== keys.length)
		issues.push('Item keys must be unique within the product.');
	return issues;
}

/** Why a handle cannot be registered, or null. */
export function handleIssue(handle: string): string | null {
	return isValidHandle(handle)
		? null
		: 'A handle is 3–32 lowercase letters, digits or hyphens, not starting or ending with a hyphen.';
}

/** Why a merchant website cannot be used, or null. Empty is allowed (no verification). In local development
 *  (`local`) a site on http://localhost or 127.0.0.1 is allowed too, so its logo can be verified before deploying. */
export function urlIssue(url: string, local = false): string | null {
	if (!url) return null;
	if (byteLength(url) > MAX_URL_BYTES) return 'The website address can be at most 200 bytes.';
	try {
		const u = new URL(url);
		const loopback = u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
		if (u.protocol !== 'https:' && !(local && loopback))
			return 'The website must start with https:// to be verified.';
	} catch {
		return 'Enter a full website address, such as https://acme.com.';
	}
	return null;
}

/** Why a payout address cannot be used, or null. `contracts` are sub3's own contracts and the stablecoin on this
 *  network: Sub3Checkout accepts them as a payout address, and nothing sent to them can ever be taken out. */
export function payToIssue(
	payTo: string,
	contracts: (string | null | undefined)[] = []
): string | null {
	if (!isAddress(payTo) || payTo.toLowerCase() === ZERO_ADDRESS)
		return 'Enter a valid payout address.';
	if (contracts.some((address) => address && address.toLowerCase() === payTo.toLowerCase()))
		return 'That is a sub3 contract or the stablecoin itself, not a wallet: payments sent there would be lost. Enter the address that should receive your payments.';
	return null;
}
