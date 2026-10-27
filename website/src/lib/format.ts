// Formatting and arithmetic for the pages, without the RPC client: pages that only need these stay small.

import { keccak256, toBytes, type Hex } from 'viem';

/** A plan id: 32 bytes of hex as given, or keccak256 of a plan name such as "pro" (the dashboard's convention). */
export function planIdOf(plan: string): Hex {
	return /^0x[0-9a-fA-F]{64}$/.test(plan) ? (plan as Hex) : keccak256(toBytes(plan));
}

export function randomBytes32(): Hex {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Dollars from 6-decimal token units: 5000000n → "5.00". */
export function usd(units: bigint | number | string): string {
	const value = BigInt(units);
	const whole = value / 1_000_000n;
	const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
	return `${whole}.${fraction.padEnd(2, '0')}`;
}

/** Token units from a dollar amount such as "5" or "0.10"; null if invalid. */
export function parseUsd(text: string): bigint | null {
	const match = /^(\d{1,12})(?:\.(\d{1,6}))?$/.exec(text.trim());
	if (!match) return null;
	return BigInt(match[1]) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0');
}

/** 1% rounded down plus $0.05, as Sub3Checkout.quote. */
export function quote(price: bigint, periods: number): { total: bigint; fee: bigint; net: bigint } {
	const total = price * BigInt(periods);
	const fee = (total * 100n) / 10_000n + 50_000n;
	return { total, fee, net: total - fee };
}

export const LIFETIME = 2n ** 64n - 1n;

const PERIODS: [number, string][] = [
	[86_400, 'day'],
	[7 * 86_400, 'week'],
	[30 * 86_400, 'month'],
	[90 * 86_400, '3 months'],
	[365 * 86_400, 'year']
];

export function periodLabel(seconds: number): string {
	if (seconds === 0) return 'one-time';
	const named = PERIODS.find(([s]) => s === seconds);
	if (named) return `every ${named[1]}`;
	const days = seconds / 86_400;
	return Number.isInteger(days) ? `every ${days} days` : `every ${seconds} s`;
}

export function shortAddress(address: string): string {
	return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

