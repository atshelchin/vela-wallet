// Formatting, ids and arithmetic for the pages, without the RPC client: pages that only need these stay small.

import { keccak256, toBytes, toHex, type Hex } from 'viem';

export type Kind = 'tier' | 'lifetime' | 'pack';

/** Sub3Checkout.Kind values (part of the ABI). Registration (0) appears only in payments. */
export const KIND_VALUE: Record<Kind, 1 | 2 | 3> = { tier: 1, lifetime: 2, pack: 3 };
export const KIND_NAME: Record<number, Kind | 'registration'> = {
	0: 'registration',
	1: 'tier',
	2: 'lifetime',
	3: 'pack'
};
export const ACTION_NAME: Record<number, 'purchase' | 'renewal' | 'upgrade'> = {
	1: 'purchase',
	2: 'renewal',
	3: 'upgrade'
};

/**
 * Dollar amounts of Sub3Checkout, in 6-decimal units. The contract scales them to the token's decimals (6–18), as
 * minPrice(), feeFlat() and merchantFee(); so do minPrice(d), feeFlat(d) and merchantFee(d) below.
 */
const MIN_PRICE_6 = 100_000n;
const FEE_FLAT_6 = 50_000n;
const MERCHANT_FEE_6 = 20_000_000n;
export const scale = (decimals: number) => 10n ** BigInt(decimals - 6);
export const minPrice = (decimals: number) => MIN_PRICE_6 * scale(decimals);
export const feeFlat = (decimals: number) => FEE_FLAT_6 * scale(decimals);
export const merchantFee = (decimals: number) => MERCHANT_FEE_6 * scale(decimals);
export const MONTH = 30 * 86_400;
export const MAX_UNITS = 120;
export const MAX_ITEMS = 32;
export const MAX_NAME_BYTES = 64;
export const MAX_URL_BYTES = 200;

const BYTES32 = /^0x[0-9a-fA-F]{64}$/;
export const isBytes32 = (value: string): value is Hex => BYTES32.test(value);
export const isAddress = (value: string): boolean => /^0x[0-9a-fA-F]{40}$/.test(value);
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
export const byteLength = (text: string) => new TextEncoder().encode(text).length;

/**
 * Sub3Checkout._checkKey: 1–32 (handles: 3–32) of a-z, 0-9 and hyphens, not starting or ending with a hyphen.
 */
export function isValidKey(key: string, minLength = 1): boolean {
	return (
		key.length >= minLength &&
		key.length <= 32 &&
		/^[a-z0-9-]+$/.test(key) &&
		!key.startsWith('-') &&
		!key.endsWith('-')
	);
}

export const isValidHandle = (handle: string) => isValidKey(handle, 3);

/** A key derived from a display name: "Pro plan" → "pro-plan". May be empty. */
export function slugKey(name: string): string {
	return name
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 32)
		.replace(/-+$/, '');
}

/** keccak256("acme"). */
export const merchantIdOf = (handle: string): Hex => keccak256(toBytes(handle));
/** keccak256("acme/app"). */
export const productIdOf = (handle: string, key: string): Hex =>
	keccak256(toBytes(`${handle}/${key}`));
/** keccak256("pro"), unique within its product. */
export const itemIdOf = (key: string): Hex => keccak256(toBytes(key));

export function randomBytes32(): Hex {
	return toHex(crypto.getRandomValues(new Uint8Array(32)));
}

/** Dollars from token units: usd(5000000n, 6) → "5.00". */
export function usd(units: bigint | number | string, decimals: number): string {
	const value = BigInt(units);
	const one = 10n ** BigInt(decimals);
	const sign = value < 0n ? '-' : '';
	const abs = value < 0n ? -value : value;
	const fraction = (abs % one).toString().padStart(decimals, '0').replace(/0+$/, '');
	return `${sign}${abs / one}.${fraction.padEnd(2, '0')}`;
}

/** A balance for display, cut (never rounded up) to cents: 14388595 at 6 decimals is "14.38". */
export function balanceUsd(units: bigint | number | string, decimals: number): string {
	const cent = 10n ** BigInt(Math.max(decimals - 2, 0));
	return usd((BigInt(units) / cent) * cent, decimals);
}

/** Token units from a dollar amount such as "5" or "0.10"; null if invalid or finer than the token allows. */
export function parseUsd(text: string, decimals: number): bigint | null {
	const match = new RegExp(`^(\\d{1,12})(?:\\.(\\d{1,${decimals}}))?$`).exec(text.trim());
	if (!match) return null;
	return (
		BigInt(match[1]) * 10n ** BigInt(decimals) +
		BigInt((match[2] ?? '').padEnd(decimals, '0') || '0')
	);
}

/** Months actually billed for `units` months of a tier: every full 12 months bill as 10. */
export function billedMonths(units: number): number {
	return units - 2 * Math.floor(units / 12);
}

/**
 * More months of a tier for no more money, if there are: every full 12 months bill as 10, so 10 and 11 months cost
 * as much as 12 or more (and 22 and 23 as 24, …). The next full year for such a number of months, else null.
 */
export function longerForNoMore(units: number, max: number): number | null {
	const year = Math.ceil(units / 12) * 12;
	return year > units && year <= max && billedMonths(year) <= billedMonths(units) ? year : null;
}

/** What `units` of an item cost and how it is split, as Sub3Checkout.quote: 1% rounded down plus feeFlat(). */
export function quote(
	kind: Kind,
	price: bigint,
	units: number,
	decimals: number
): { total: bigint; fee: bigint; net: bigint } {
	const billed = kind === 'tier' ? billedMonths(units) : units;
	const total = price * BigInt(billed);
	const fee = (total * 100n) / 10_000n + feeFlat(decimals);
	return { total, fee, net: total - fee };
}

export function shortAddress(address: string): string {
	return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function date(seconds: number | bigint): string {
	return new Date(Number(seconds) * 1000).toLocaleDateString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric'
	});
}
