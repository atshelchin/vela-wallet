// Drafts of merchants, products and items in the dashboard, checked against the contract's rules before the wallet
// is asked (Sub3Checkout._checkKey, _setItem).

import type { ItemInput, ItemRecord } from './contract';
import { money, normalizeAmount, number, t } from './i18n/index';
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

/** The price typed in the draft, in token units: "5,50" is read as 5.50 where the comma is the decimal separator. */
export const draftPrice = (d: ItemDraft, decimals: number) =>
	parseUsd(normalizeAmount(d.price), decimals);

/** The item's key: as typed, or derived from its name. */
export const draftKey = (d: ItemDraft) => d.key.trim() || slugKey(d.name);

const MAX_U96 = 2n ** 96n;

/** The ItemInput struct for setItem / createProduct. Assumes itemIssues(d) is empty. */
export function itemInput(d: ItemDraft, decimals: number): ItemInput {
	return {
		kind: KIND_VALUE[d.kind],
		level: d.kind === 'tier' ? Number(d.level) : 0,
		price: draftPrice(d, decimals) ?? 0n,
		credits: d.kind === 'pack' ? BigInt(d.credits) : 0n,
		active: d.active,
		key: draftKey(d),
		name: d.name.trim()
	};
}

export function itemIssues(
	d: ItemDraft,
	decimals: number,
	label = d.name.trim() || t('dashboard.issueItemFallback')
): string[] {
	const issues: string[] = [];
	const key = draftKey(d);
	const name = d.name.trim();
	if (!name || byteLength(name) > MAX_NAME_BYTES)
		issues.push(t('dashboard.issueItemName', { item: label }));
	if (!isValidKey(key)) issues.push(t('dashboard.issueItemKey', { item: label }));
	const price = draftPrice(d, decimals);
	if (price === null || price < minPrice(decimals) || price >= MAX_U96)
		issues.push(
			t('dashboard.issueItemPrice', { item: label, min: money(minPrice(decimals), decimals) })
		);
	if (d.kind === 'tier') {
		const level = Number(d.level);
		if (!Number.isInteger(level) || level < 1 || level > 65535)
			issues.push(t('dashboard.issueItemLevel', { item: label }));
	}
	if (
		d.kind === 'pack' &&
		!(/^\d{1,29}$/.test(d.credits) && BigInt(d.credits) > 0n && BigInt(d.credits) < MAX_U96)
	)
		issues.push(t('dashboard.issueItemCredits', { item: label }));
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
	if (!name || byteLength(name) > MAX_NAME_BYTES) issues.push(t('dashboard.issueProductName'));
	if (!isValidKey(productKey(p))) issues.push(t('dashboard.issueProductKey'));
	if (p.items.length > MAX_ITEMS) issues.push(t('dashboard.issueTooManyItems'));
	p.items.forEach((d, i) =>
		issues.push(
			...itemIssues(
				d,
				decimals,
				d.name.trim() || t('dashboard.issueItemNumbered', { n: number(i + 1) })
			)
		)
	);
	const keys = p.items.map(draftKey);
	if (new Set(keys).size !== keys.length) issues.push(t('dashboard.issueDuplicateKeys'));
	return issues;
}

/** Why a handle cannot be registered, or null. */
export function handleIssue(handle: string): string | null {
	return isValidHandle(handle) ? null : t('dashboard.issueHandle');
}

/** Why a merchant website cannot be used, or null. Empty is allowed (no verification). In local development
 *  (`local`) a site on http://localhost or 127.0.0.1 is allowed too, so its logo can be verified before deploying. */
export function urlIssue(url: string, local = false): string | null {
	if (!url) return null;
	if (byteLength(url) > MAX_URL_BYTES) return t('dashboard.issueUrlTooLong');
	try {
		const u = new URL(url);
		const loopback = u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname);
		if (u.protocol !== 'https:' && !(local && loopback)) return t('dashboard.issueUrlHttps');
	} catch {
		return t('dashboard.issueUrlInvalid');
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
		return t('dashboard.issuePayToInvalid');
	if (contracts.some((address) => address && address.toLowerCase() === payTo.toLowerCase()))
		return t('dashboard.issuePayToContract');
	return null;
}
