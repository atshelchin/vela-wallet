// The sub3 API (server/src/api): chains, products, subscription status, quotes and sign-in.

import { API } from './config';

export interface ChainInfo {
	chainId: string; // CAIP-2, e.g. "eip155:8453"
	name: string;
	symbol: string;
	token: `0x${string}`;
	contract: `0x${string}` | null;
	live: boolean;
	explorer?: string;
	addEthereumChain?: Record<string, unknown>;
}

export interface PlanInfo {
	planId: `0x${string}`;
	name: string;
	price: string;
	priceUnits: string;
	period: number;
	active: boolean;
}

export interface ProductOnChain {
	name: string;
	owner: `0x${string}`;
	payTo: `0x${string}`;
	creator: `0x${string}`;
	salt: `0x${string}`;
	plans: PlanInfo[];
	token: `0x${string}`;
	symbol: string;
	contract: `0x${string}`;
}

export interface Status {
	active: boolean;
	expiresAt: number;
	lifetime: boolean;
	chains: Record<string, { start: number; end: number } | null | { error: string }>;
	partial: boolean;
}

export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string
	) {
		super(message);
	}
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(`${API}${path}`, init);
	const body = await response.json().catch(() => ({}));
	if (!response.ok) throw new ApiError(response.status, body.error ?? `HTTP ${response.status}`);
	return body as T;
}

let chainsPromise: Promise<ChainInfo[]> | undefined;

export function chains(): Promise<ChainInfo[]> {
	chainsPromise ??= call<{ chains: ChainInfo[] }>('/v1/chains').then((r) => r.chains);
	return chainsPromise;
}

export async function liveChains(): Promise<ChainInfo[]> {
	return (await chains()).filter((c) => c.live);
}

export function product(productId: string) {
	return call<{ product: string; chains: Record<string, ProductOnChain | null | { error: string }> }>(
		`/v1/products/${productId}`
	);
}

export function status(productId: string, plan: string, user: string, tx?: { chain: string; hash: string }) {
	const query = new URLSearchParams({ product: productId, plan, user });
	if (tx) {
		query.set('chain', tx.chain);
		query.set('tx', tx.hash);
	}
	return call<Status>(`/v1/status?${query}`);
}

export function authNonce() {
	return call<{ nonce: string; issuedAt: string; domain: string; uri: string }>('/v1/auth/nonce', {
		method: 'POST'
	});
}

export function authVerify(message: string, signature: string) {
	return call<{ address: string; audience: string; token: string; expiresAt: number }>('/v1/auth/verify', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ message, signature })
	});
}

export function chainNumber(caip2: string): number {
	return Number(caip2.split(':')[1]);
}

export function rpcUrl(caip2: string): string {
	return `${API}/v1/rpc/${chainNumber(caip2)}`;
}
