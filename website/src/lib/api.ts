// The sub3 HTTP API v1 (docs/INTERFACES.md §2): the network, merchants, products, access, orders, quotes, stats
// and sign-in. Types follow the spec's response shapes; unknown fields are ignored.

import { API, ENVIRONMENT } from './config';
import type { Kind } from './format';
import { t } from './i18n/index';

type Hex = `0x${string}`;

/** A network a purchase can also be paid on: the payer signs a transfer of its USDC there (§2.9). */
export interface SourceNetwork {
	chainId: number;
	name: string;
	token: Hex;
	symbol: string;
	decimals: number;
	portal: Hex;
	/** The fixed fee for carrying a payment from there, in token units. */
	relayFee: string;
	explorer: string | null;
	addEthereumChain: Record<string, unknown> | null;
}

export interface Network {
	environment: 'production' | 'sandbox' | 'local';
	chainId: number;
	name: string;
	token: Hex;
	symbol: string;
	/** The token's decimals (6–18): every *Units amount is in these units. */
	decimals: number;
	contract: Hex;
	/** The Sub3Router that buys for x402 payments, where they are offered. */
	router?: Hex | null;
	/** Other networks a purchase can be paid on (§2.1 `sources`): their USDC crosses to this one. */
	sources?: SourceNetwork[];
	explorer: string;
	addEthereumChain: Record<string, unknown>;
	confirmations: number;
	testnet: boolean;
}

export interface Merchant {
	handle: string;
	merchantId: Hex;
	owner: Hex;
	pendingOwner: Hex;
	payTo: Hex;
	url: string;
	registeredAt: number;
	/** null: the domain is not verified (§4). */
	verified: { domain: string; logo: string } | null;
}

export interface Item {
	key: string;
	itemId: Hex;
	kind: Kind;
	name: string;
	active: boolean;
	/** Tiers only; 0 otherwise. */
	level: number;
	/** Tiers: per month. */
	price: string;
	priceUnits: string;
	/** Packs only; "0" otherwise. */
	credits: string;
}

export interface Product {
	product: string; // "acme/app"
	productId: Hex;
	key: string;
	name: string;
	merchant: Merchant;
	items: Item[];
	chainId: number;
	contract: Hex;
	token: Hex;
}

export interface Access {
	product: string;
	productId: Hex;
	user: Hex;
	/** null: never subscribed. Still returned after expiry, with active false. */
	membership: {
		active: boolean;
		tier: string;
		tierId: Hex;
		level: number;
		start: number;
		end: number;
		generation: string;
		revision: string;
		cycle: { id: Hex; index: string; start: number; end: number } | null;
	} | null;
	/** Keys of the lifetime items the user owns. */
	lifetime: string[];
	chainId: number;
	contract: Hex;
	blockNumber: number;
	confirmed: boolean;
	checkedAt: number;
}

export interface Order {
	payer: Hex;
	orderId: Hex;
	product: string;
	productId: Hex;
	item: string;
	itemId: Hex;
	kind: Kind;
	action: 'purchase' | 'renewal' | 'upgrade';
	user: Hex;
	units: number;
	credits: string;
	amount: string;
	amountUnits: string;
	paidAt: number;
	blockNumber: number;
	generation: string;
	revision: string;
	confirmations: number;
	requiredConfirmations: number;
	confirmed: boolean;
	chainId: number;
	contract: Hex;
}

export interface OrderList {
	total: string;
	offset: number;
	limit: number;
	nextOffset: string;
	orders: Order[];
}

export interface Quote {
	units: number;
	total: string;
	fee: string;
	net: string;
	totalUnits: string;
	feeUnits: string;
	netUnits: string;
}

export interface Stats {
	merchants?: number;
	products?: number;
	revenue: string;
	revenueUnits: string;
	fees: string;
	feesUnits?: string;
	payments: number;
	customers: number;
	items?: {
		key: string;
		revenue: string;
		revenueUnits: string;
		payments: number;
		customers: number;
	}[];
	/** Global only: merchants × merchantFee(), and the block the answer was read at. */
	registrationFees?: string;
	registrationFeesUnits?: string;
	blockNumber?: number;
}

/** One merchant in `GET /v1/stats/merchants` (§2.7). */
export interface MerchantStats {
	/** Place in registration order: 1 is the first merchant ever. */
	number: number;
	handle: string;
	merchantId: string;
	url: string;
	registeredAt: number;
	products: number;
	revenue: string;
	revenueUnits: string;
	fees: string;
	feesUnits: string;
	payments: number;
	customers: number;
}

export interface MerchantStatsPage {
	total: number;
	offset: number;
	limit: number;
	order: 'newest' | 'oldest';
	blockNumber: number;
	merchants: MerchantStats[];
}

/** An API error: `{error, code}` (§2). `code` is machine-readable, e.g. "unknown_product" or "unavailable". */
export class ApiError extends Error {
	constructor(
		readonly status: number,
		message: string,
		readonly code: string = ''
	) {
		super(message);
	}
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(`${API}${path}`, init);
	const body: unknown = await response.json().catch(() => ({}));
	if (!response.ok) {
		const record = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
		const error = typeof record.error === 'string' ? record.error : `HTTP ${response.status}`;
		const code = typeof record.code === 'string' ? record.code : '';
		throw new ApiError(response.status, error, code);
	}
	return body as T;
}

const q = (params: Record<string, string | number | undefined>) =>
	new URLSearchParams(
		Object.entries(params).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]]))
	).toString();

/** "acme/app" → "acme/app" path segments; "0x…" → "0x…". */
const productPath = (product: string) =>
	product.startsWith('0x')
		? encodeURIComponent(product)
		: product.split('/').map(encodeURIComponent).join('/');

let networkPromise: Promise<Network> | undefined;

/** This environment's chain and contract. Refuses an API of another environment. */
export function network(): Promise<Network> {
	networkPromise ??= call<Network>('/v1/network', { signal: AbortSignal.timeout(15_000) })
		.then(async (n) => {
			if (n.environment && n.environment !== 'local' && n.environment !== ENVIRONMENT) {
				throw new ApiError(503, t('errors.apiEnvironmentMismatch'), 'unavailable');
			}
			// Amounts are never assumed to have 6 decimals: an API without the field is answered by the token.
			if (typeof n.decimals !== 'number') n.decimals = await tokenDecimals(n);
			return n;
		})
		.catch((error) => {
			networkPromise = undefined; // A temporary outage must not poison every retry until reload.
			throw error;
		});
	return networkPromise;
}

/** ERC-20 decimals() through the RPC proxy. */
async function tokenDecimals(n: Pick<Network, 'chainId' | 'token'>): Promise<number> {
	const response = await fetch(rpcUrl(n.chainId), {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			jsonrpc: '2.0',
			id: 1,
			method: 'eth_call',
			params: [{ to: n.token, data: '0x313ce567' }, 'latest']
		})
	});
	const body = (await response.json()) as { result?: string };
	const decimals = Number(BigInt(body.result || '0x0'));
	if (!body.result || decimals < 6 || decimals > 18)
		throw new ApiError(502, t('errors.apiTokenDecimals'), 'unavailable');
	return decimals;
}

export const merchant = (handle: string) =>
	call<Merchant>(`/v1/merchants/${encodeURIComponent(handle)}`);

/** Whether the site that opened a hosted page declares itself `merchant`'s, and its logo (INTERFACES.md §4). */
export interface SiteDeclaration {
	origin: string;
	merchant: string;
	verified: boolean;
	domain: string | null;
	logo: string | null;
}

export const siteDeclaration = (origin: string, merchant: string) =>
	call<SiteDeclaration>(`/v1/sites?${q({ origin, merchant })}`);

export const merchantProducts = (handle: string) =>
	call<{ products: { key: string; productId: Hex; name: string }[] }>(
		`/v1/merchants/${encodeURIComponent(handle)}/products`
	);

export const merchantsOwnedBy = (owner: string) =>
	call<{ merchants: string[] }>(`/v1/merchants?${q({ owner })}`);

/** `acme/app` or a 0x productId. */
export const product = (ref: string) => call<Product>(`/v1/products/${productPath(ref)}`);

export const access = (
	productRef: string,
	user: string,
	view: 'confirmed' | 'latest' = 'confirmed'
) => call<Access>(`/v1/access?${q({ product: productRef, user, view })}`);

export const order = (payer: string, orderId: string) =>
	call<Order>(`/v1/orders/${encodeURIComponent(payer)}/${encodeURIComponent(orderId)}`);

export const orders = (productRef: string, user: string, offset = 0, limit = 50) =>
	call<OrderList>(`/v1/orders?${q({ product: productRef, user, offset, limit })}`);

export const quote = (productRef: string, item: string, units: number) =>
	call<Quote>(`/v1/quote?${q({ product: productRef, item, units })}`);

export const stats = (scope: { merchant?: string; product?: string } = {}) =>
	call<Stats>(`/v1/stats?${q(scope)}`);

export const merchantStats = (
	page: { offset?: number; limit?: number; order?: 'newest' | 'oldest' } = {}
) => call<MerchantStatsPage>(`/v1/stats/merchants?${q(page)}`);

export function authNonce() {
	return call<{ nonce: string; issuedAt: string; expiresAt?: string; domain: string; uri: string }>(
		'/v1/auth/nonce',
		{ method: 'POST' }
	);
}

export function authVerify(message: string, signature: string) {
	return call<{ address: string; audience: string; token: string; expiresAt: number }>(
		'/v1/auth/verify',
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ message, signature })
		}
	);
}

/** The API's read-only JSON-RPC proxy for a chain. */
export function rpcUrl(chainId: number): string {
	return `${API}/v1/rpc/${chainId}`;
}

/** CAIP-2 of the network, as wallets report it: "eip155:5042". */
export const caip2 = (n: Pick<Network, 'chainId'>) => `eip155:${n.chainId}`;
