// The merchant dashboard's data, read straight from Sub3Checkout, and the calls it sends from the owner's wallet.

import type { Address, Hex } from 'viem';
import { merchant as fetchMerchant, type Merchant, type Network } from './api';
import {
	encode,
	getItem,
	getMerchant,
	getProduct,
	globalStats,
	itemIdsOf,
	itemStats,
	merchantStats,
	merchantsOf,
	payments,
	productStats,
	productsOf,
	type ItemInput,
	type ItemRecord,
	type MerchantRecord,
	type ProductRecord,
	type Receipt,
	type StatsRecord
} from './contract';
import { merchantIdOf, ZERO_ADDRESS } from './format';

export interface MerchantSummary {
	merchantId: Hex;
	record: MerchantRecord;
	stats: StatsRecord;
	/** From the API: null when not verified, undefined when the API could not tell. */
	verified: Merchant['verified'] | undefined;
}

export interface ProductSummary {
	productId: Hex;
	record: ProductRecord;
	stats: StatsRecord;
}

export interface ItemSummary extends ItemRecord {
	itemId: Hex;
	stats: StatsRecord;
}

export interface ProductDetail extends ProductSummary {
	items: ItemSummary[];
}

async function verification(handle: string): Promise<Merchant['verified'] | undefined> {
	try {
		return (await fetchMerchant(handle)).verified;
	} catch {
		return undefined;
	}
}

export async function loadMerchant(network: Network, merchantId: Hex): Promise<MerchantSummary> {
	const [record, stats] = await Promise.all([
		getMerchant(network, merchantId),
		merchantStats(network, merchantId)
	]);
	return { merchantId, record, stats, verified: await verification(record.handle) };
}

/** The merchants `owner` owns, oldest first. */
export async function loadMerchants(network: Network, owner: Address): Promise<MerchantSummary[]> {
	const [ids] = await merchantsOf(network, owner, 0n, 200n);
	return Promise.all(ids.map((id) => loadMerchant(network, id)));
}

/** A registered merchant by handle, or null. */
export async function findMerchant(
	network: Network,
	handle: string
): Promise<MerchantRecord | null> {
	const record = await getMerchant(network, merchantIdOf(handle));
	return record.owner.toLowerCase() === ZERO_ADDRESS ? null : record;
}

export async function loadProducts(network: Network, merchantId: Hex): Promise<ProductSummary[]> {
	const [ids] = await productsOf(network, merchantId, 0n, 200n);
	return Promise.all(
		ids.map(async (productId) => {
			const [record, stats] = await Promise.all([
				getProduct(network, productId),
				productStats(network, productId)
			]);
			return { productId, record, stats };
		})
	);
}

export async function loadProduct(network: Network, productId: Hex): Promise<ProductDetail> {
	const [record, stats, ids] = await Promise.all([
		getProduct(network, productId),
		productStats(network, productId),
		itemIdsOf(network, productId)
	]);
	const items = await Promise.all(
		ids.map(async (itemId) => {
			const [item, s] = await Promise.all([
				getItem(network, productId, itemId),
				itemStats(network, productId, itemId)
			]);
			return { ...item, itemId, stats: s };
		})
	);
	return { productId, record, stats, items };
}

/** The latest payments for a product, newest first. */
export async function loadPayments(
	network: Network,
	productId: Hex,
	limit = 25
): Promise<Receipt[]> {
	const [, total] = await payments(network, productId, 0n, 0n);
	const offset = total > BigInt(limit) ? total - BigInt(limit) : 0n;
	const [page] = await payments(network, productId, offset, BigInt(limit));
	return [...page].reverse();
}

export async function loadGlobalStats(network: Network) {
	const [merchants, products, totals] = await globalStats(network);
	return { merchants: Number(merchants), products: Number(products), totals };
}

// --- transactions ---

export const registerMerchantData = (handle: string, url: string, payTo: Address) =>
	encode('registerMerchant', [handle, url, payTo]);
export const setMerchantData = (merchantId: Hex, payTo: Address, url: string) =>
	encode('setMerchant', [merchantId, payTo, url]);
export const transferMerchantData = (merchantId: Hex, newOwner: Address) =>
	encode('transferMerchant', [merchantId, newOwner]);
export const acceptMerchantData = (merchantId: Hex) => encode('acceptMerchant', [merchantId]);
export const createProductData = (merchantId: Hex, key: string, name: string, items: ItemInput[]) =>
	encode('createProduct', [merchantId, key, name, items]);
export const setProductData = (productId: Hex, name: string) =>
	encode('setProduct', [productId, name]);
export const setItemData = (productId: Hex, item: ItemInput) =>
	encode('setItem', [productId, item]);

// --- integration ---

/** The one-line prompt a developer gives their coding agent (the same sentence llms.txt documents; it always
 *  names https://sub3.dev/llms.txt, which covers the sandbox and production, except in local development). */
export { promptFor } from './docs/prompt';

/** The domain a merchant website can be verified on: the host of an https:// url (in local development also
 *  http://localhost or 127.0.0.1, with its port), or null. */
export function domainOf(url: string, local = false): string | null {
	try {
		const u = new URL(url);
		if (u.protocol === 'https:') return u.hostname;
		return local && u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)
			? u.host
			: null;
	} catch {
		return null;
	}
}

/** The /.well-known/sub3.json a merchant publishes on its domain (INTERFACES.md §4). */
export function wellKnown(handle: string, logo = '/logo.png'): string {
	return `{ "merchant": ${JSON.stringify(handle)}, "logo": ${JSON.stringify(logo)} }`;
}
