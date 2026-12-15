/**
 * Everything the API needs from sub3 (https://sub3.dev/llms.txt): who the
 * caller is (the session JWT), what they may use (`GET /v1/access`), which
 * credit packs they paid for (`GET /v1/orders`), and where an agent can buy
 * more (sub3's x402 purchase links). Follows sub3's reference backend
 * (examples/node/sub3.mjs) step for step; only the ledger is D1.
 *
 * sub3 failing to answer is never "not paid": a 429, a 5xx or a network
 * failure is a 503, and the caller keeps its session.
 */
import { createRemoteJWKSet, customFetch, decodeJwt, jwtVerify, type JWTVerifyGetKey } from 'jose';
import type { Ledger } from './ledger.ts';
import { planPointsFor } from './pricing.ts';
import { Problem } from './problem.ts';
import type { Fetch } from './transport.ts';

export const SUB3_PRODUCTION = 'https://sub3.dev';
export const SUB3_SANDBOX = 'https://sub3.dev/sandbox';

/** The environment the Worker reads (wrangler.jsonc vars and secrets). */
export interface ElumeEnv {
	SUB3_SITE?: string;
	/** sub3's API base when it is not the site (tests, a fake sub3). */
	SUB3_API?: string;
	SUB3_PRODUCT?: string;
	APP_ORIGIN?: string;
	ELUME_BILLING?: string;
	DB?: unknown;
	alchemy_key?: string;
	openrouter_key?: string;
	ELUME_AI_MODEL?: string;
	ELUME_AI_VERIFIER_MODEL?: string;
	ELUME_AI_READER_MODEL?: string;
	ELUME_AI_SOURCE?: string;
	ELUME_ADMINS?: string;
}

export interface Sub3Config {
	/** JWT issuer and hosted pages, e.g. https://sub3.dev/sandbox. */
	site: string;
	/** API base; the same as `site` on sub3.dev. */
	api: string;
	/** This app's exact origin: the JWT audience. */
	origin: string;
	/** `handle/key`. */
	product: string;
	environment: 'live' | 'sandbox';
}

export type Billing =
	| { mode: 'off' }
	| { mode: 'live' | 'sandbox'; config: Sub3Config }
	| { mode: 'unconfigured'; reason: string };

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const PRODUCT = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])\/[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

/** A base URL with no trailing slash, query or fragment; https outside localhost. */
function exactBase(value: string, { origin }: { origin: boolean }): string | null {
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		return null;
	}
	const exact = origin ? url.origin : url.origin + url.pathname.replace(/\/$/, '');
	if (exact !== value) return null;
	if (url.protocol !== 'https:' && !LOCAL_HOSTS.has(url.hostname)) return null;
	return exact;
}

/**
 * How this deployment bills, from its environment. Fails closed: without a
 * product, origin and ledger the paid API answers 503, and `ELUME_BILLING=off`
 * is honoured only in development or on a local host, never on a public one.
 */
export function billingOf(env: ElumeEnv, at: { host: string; dev: boolean }): Billing {
	if (text(env.ELUME_BILLING) === 'off') {
		const hostname = at.host.replace(/:\d+$/, '');
		if (at.dev || LOCAL_HOSTS.has(hostname)) return { mode: 'off' };
		return { mode: 'unconfigured', reason: 'ELUME_BILLING=off is for local development only' };
	}
	const product = text(env.SUB3_PRODUCT);
	if (!product) return { mode: 'unconfigured', reason: 'SUB3_PRODUCT is not set' };
	if (!PRODUCT.test(product)) {
		return { mode: 'unconfigured', reason: 'SUB3_PRODUCT is not a sub3 product (handle/key)' };
	}
	const site = exactBase(text(env.SUB3_SITE) || SUB3_SANDBOX, { origin: false });
	if (!site) return { mode: 'unconfigured', reason: 'SUB3_SITE is not an exact https base URL' };
	const api = exactBase(text(env.SUB3_API) || site, { origin: false });
	if (!api) return { mode: 'unconfigured', reason: 'SUB3_API is not an exact https base URL' };
	const origin = exactBase(text(env.APP_ORIGIN), { origin: true });
	if (!origin) return { mode: 'unconfigured', reason: 'APP_ORIGIN is not set to an exact origin' };
	if (!env.DB) return { mode: 'unconfigured', reason: 'the D1 binding DB is missing' };
	const environment = site === SUB3_PRODUCTION ? 'live' : 'sandbox';
	return { mode: environment, config: { site, api, origin, product, environment } };
}

// ---------------------------------------------------------------------------
// sub3's answers (only the fields used; unknown fields are ignored)
// ---------------------------------------------------------------------------

export interface Cycle {
	id: string;
	index: string;
	start: number;
	end: number;
}
export interface Membership {
	active: boolean;
	tier: string;
	level: number;
	start: number;
	end: number;
	cycle: Cycle | null;
}
export interface Access {
	product: string;
	user: string;
	membership: Membership | null;
	lifetime: string[];
}
export interface Item {
	key: string;
	kind: 'tier' | 'lifetime' | 'pack';
	name: string;
	active: boolean;
	level: number;
	price: string;
	credits: string;
}
export interface Network {
	chainId: number;
	contract: string | null;
	router: string | null;
}
export interface Order {
	payer: string;
	orderId: string;
	product: string;
	item: string;
	kind: 'tier' | 'lifetime' | 'pack';
	user: string;
	credits: string;
	confirmed: boolean;
	chainId: number;
	contract: string;
}

/** What a user may use now, from `GET /v1/access` and pricing.ts. */
export interface Entitlements {
	/** An active plan: pack points can be spent (they are frozen without one). */
	member: boolean;
	tier: string | null;
	level: number;
	end: number | null;
	/** The plan-point cycle's id, or null. */
	cycle: string | null;
	/** When that cycle ends (Unix seconds): its plan points expire then. */
	cycleEnd: number | null;
	/** The cycle's plan points (0 without a cycle). */
	quota: number;
}

export function entitlements(access: Access, nowSeconds: number): Entitlements {
	const m = access.membership;
	const member = m?.active && m.start <= nowSeconds && m.end > nowSeconds ? m : null;
	const cycle = member?.cycle && member.cycle.end > nowSeconds ? member.cycle : null;
	const quota = cycle && member ? planPointsFor(member.level) : 0;
	return {
		member: Boolean(member),
		tier: member?.tier ?? null,
		level: member?.level ?? 0,
		end: member?.end ?? null,
		cycle: cycle && quota > 0 ? cycle.id : null,
		cycleEnd: cycle && quota > 0 ? cycle.end : null,
		quota: cycle ? quota : 0
	};
}

export interface PurchaseLink {
	item: string;
	name: string;
	price: string;
	credits: string;
	/** sub3's x402 resource: GET it with any x402 v2 client. */
	url: string;
	/** The same pack on sub3's hosted checkout, for a person. */
	checkout: string;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
/** Credits are SQLite integers read back as JS numbers: never more than 2^53 − 1. */
const MAX_CREDITS = BigInt(Number.MAX_SAFE_INTEGER);
const ORDER_ID = /^0x[0-9a-fA-F]{64}$/;
const INVALID_TOKEN = new Set([
	'ERR_JWT_EXPIRED',
	'ERR_JWT_CLAIM_VALIDATION_FAILED',
	'ERR_JWT_INVALID',
	'ERR_JWS_INVALID',
	'ERR_JWS_SIGNATURE_VERIFICATION_FAILED',
	'ERR_JWKS_NO_MATCHING_KEY',
	'ERR_JOSE_ALG_NOT_ALLOWED'
]);

export interface Sub3Deps {
	fetch?: Fetch;
	/** Milliseconds. */
	now?: () => number;
	/** Session-key resolver; default: sub3's JWKS for `api`. */
	keys?: JWTVerifyGetKey;
}

const ACCESS_TTL = 60_000;
/**
 * When sub3 cannot be reached, a membership it confirmed earlier is honoured
 * until its own end, but only if that answer is at most this old.
 */
export const ACCESS_FALLBACK_MAX_AGE = 10 * 60_000;
const ITEMS_TTL = 60_000;
const NETWORK_TTL = 10 * 60_000;
/** At most one order sync per user in this window (each is a sub3 read). */
const SYNC_EVERY = 2_000;

export class Sub3 {
	readonly config: Sub3Config;
	readonly #fetch: Fetch;
	readonly #now: () => number;
	readonly #keys: JWTVerifyGetKey;
	readonly #access = new Map<string, { at: number; access: Access }>();
	#items: { at: number; items: Item[] } | undefined;
	#network: { at: number; network: Network } | undefined;
	readonly #synced = new Map<string, number>();

	constructor(config: Sub3Config, deps: Sub3Deps = {}) {
		this.config = config;
		this.#fetch = deps.fetch ?? ((input, init) => fetch(input, init));
		this.#now = deps.now ?? (() => Date.now());
		this.#keys =
			deps.keys ??
			createRemoteJWKSet(new URL(`${config.api}/.well-known/jwks.json`), {
				[customFetch]: (url, init) => this.#fetch(url, init)
			});
	}

	/** GET a sub3 API path. 404 keeps its code; 429/5xx/network → 503 (unknown, never "unpaid"). */
	async get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
		const url = new URL(this.config.api + path);
		for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
		let response: Response | undefined;
		// Two retries for a read that never got an answer (sub3 can take 15 s): reads are idempotent.
		for (let attempt = 0; !response; attempt++) {
			try {
				response = await this.#fetch(url, { signal: AbortSignal.timeout(15_000) });
			} catch (error) {
				const cause = (error as { cause?: { code?: string } }).cause?.code ?? (error as Error).name;
				console.warn(`[sub3] ${path} could not be reached (${cause}), attempt ${attempt + 1}`);
				if (attempt >= 2)
					throw new Problem(503, 'upstream', 'sub3 could not be reached; try again');
			}
		}
		const body = (await response.json().catch(() => ({}))) as T & { error?: string; code?: string };
		if (response.ok) return body;
		if (response.status === 404) {
			throw new Problem(404, 'not_found', body.error ?? 'not found', { sub3: body.code });
		}
		if (response.status === 429 || response.status >= 500) {
			console.warn(`[sub3] ${path} answered ${response.status} ${body.code ?? ''}`);
			throw new Problem(503, 'upstream', 'sub3 could not answer right now; try again');
		}
		console.error(`[sub3] ${path} answered ${response.status} ${body.code ?? ''}`);
		throw new Problem(500, 'internal', 'sub3 rejected a request from this server');
	}

	/**
	 * The caller's address (lowercase) from a sub3 session token. A bad token
	 * is 401 (sign in again); failing to fetch sub3's keys is 503 (retry).
	 */
	/**
	 * @param requestOrigin the origin the request arrived on, to explain a
	 *   token issued to it when this deployment's audience (APP_ORIGIN) differs.
	 */
	async verifySession(token: string, requestOrigin?: string): Promise<string> {
		try {
			const { payload } = await jwtVerify(token, this.#keys, {
				algorithms: ['EdDSA'],
				issuer: this.config.site,
				audience: this.config.origin,
				requiredClaims: ['exp', 'sub'],
				currentDate: new Date(this.#now())
			});
			if (typeof payload.sub !== 'string' || !ADDRESS.test(payload.sub)) {
				throw new Problem(401, 'sign_in', 'Invalid session: sign in again');
			}
			return payload.sub.toLowerCase();
		} catch (error) {
			if (error instanceof Problem) throw error;
			const code = (error as { code?: string }).code ?? '';
			if (INVALID_TOKEN.has(code)) {
				// A wrong "aud" means APP_ORIGIN is not the page's exact origin.
				const claim = (error as { claim?: string }).claim ?? '';
				if (claim === 'aud') throw this.#wrongAudience(token, requestOrigin);
				console.warn(`[sub3] session rejected: ${code} ${claim}`);
				throw new Problem(401, 'sign_in', 'Sign in again');
			}
			throw new Problem(503, 'upstream', 'Could not check your session; try again');
		}
	}

	/** A valid sub3 token for another audience: say which one this deployment expects. */
	#wrongAudience(token: string, requestOrigin?: string): Problem {
		let aud: unknown;
		try {
			aud = decodeJwt(token).aud;
		} catch {
			aud = undefined;
		}
		const tokenAudience = Array.isArray(aud) ? aud.join(', ') : typeof aud === 'string' ? aud : '';
		const expected = this.config.origin;
		const here = requestOrigin && requestOrigin !== expected ? requestOrigin : null;
		// One line per rejected audience, saying what to fix.
		console.warn(
			`[sub3] session rejected: token audience ${tokenAudience || '(none)'} is not this deployment's APP_ORIGIN ${expected}` +
				(here
					? ` (the request came in on ${here}; set APP_ORIGIN to the origin users sign in on)`
					: '')
		);
		return new Problem(
			401,
			'sign_in',
			`This deployment expects audience ${expected}; this token is for ${tokenAudience || 'another audience'}.` +
				(here && tokenAudience === here
					? ` It answers on ${here}, but session tokens must be issued to ${expected} (its APP_ORIGIN).`
					: '') +
				` Sign in again for ${expected}.`,
			{ expectedAudience: expected, tokenAudience: tokenAudience || null }
		);
	}

	/**
	 * `GET /v1/access`, cached 60 s per user; dropped early when the membership
	 * or cycle ended. If sub3 cannot be reached, a membership it confirmed
	 * earlier still counts until that membership's own end (and its cycle's):
	 * sub3 said it runs until then, so its silence now changes nothing. With no
	 * such answer on record the failure stays a 503: unknown, never "unpaid".
	 */
	async access(user: string, { fresh = false } = {}): Promise<Access> {
		const now = this.#now();
		const hit = this.#access.get(user);
		const m = hit?.access.membership;
		const ended = m?.active && (m.end * 1000 <= now || (m.cycle && m.cycle.end * 1000 <= now));
		if (hit && !fresh && !ended && now - hit.at < ACCESS_TTL) return hit.access;
		let access: Access;
		try {
			access = await this.get<Access>('/v1/access', { product: this.config.product, user });
		} catch (error) {
			const unreachable = error instanceof Problem && error.code === 'upstream';
			const recent = hit !== undefined && now - hit.at < ACCESS_FALLBACK_MAX_AGE;
			if (unreachable && hit && recent && m?.active && !ended && !fresh) {
				console.warn('[sub3] /v1/access unreachable: using the membership it confirmed earlier');
				return hit.access;
			}
			throw error;
		}
		if (
			typeof access.user !== 'string' ||
			access.user.toLowerCase() !== user ||
			access.product !== this.config.product ||
			!Array.isArray(access.lifetime)
		) {
			throw new Problem(503, 'upstream', 'Unexpected answer from sub3');
		}
		if (this.#access.size > 10_000) this.#access.clear();
		this.#access.set(user, { at: now, access });
		return access;
	}

	async network(): Promise<Network> {
		const now = this.#now();
		if (this.#network && now - this.#network.at < NETWORK_TTL) return this.#network.network;
		const network = await this.get<Network>('/v1/network');
		this.#network = { at: now, network };
		return network;
	}

	/** The product's active items, at most a minute old. */
	async items(): Promise<Item[]> {
		const now = this.#now();
		if (!this.#items || now - this.#items.at >= ITEMS_TTL) {
			const product = await this.get<{ items?: Item[] }>(`/v1/products/${this.config.product}`);
			if (!Array.isArray(product.items)) throw new Problem(503, 'upstream', 'Unexpected product');
			this.#items = { at: now, items: product.items };
		}
		return this.#items.items.filter((item) => item.active);
	}

	checkoutUrl(item: string, user: string, units?: number): string {
		const params = new URLSearchParams({ product: this.config.product, item, user });
		if (units) params.set('units', String(units));
		return `${this.config.site}/checkout?${params}`;
	}

	x402Url(item: string, user: string): string {
		return `${this.config.api}/v1/x402/${this.config.product}/${item}?user=${user}`;
	}

	loginUrl(): string {
		return `${this.config.site}/login?merchant=${this.config.product.split('/')[0]}`;
	}

	/**
	 * One x402 link per active pack, where sub3 offers x402 purchases (its
	 * `/v1/network` names a router); none elsewhere.
	 */
	async purchaseLinks(user: string): Promise<PurchaseLink[]> {
		const [{ router }, items] = await Promise.all([this.network(), this.items()]);
		if (!router) return [];
		return items
			.filter((item) => item.kind === 'pack')
			.map(({ key, name, price, credits }) => ({
				item: key,
				name,
				price,
				credits,
				url: this.x402Url(key, user),
				checkout: this.checkoutUrl(key, user)
			}));
	}

	/** Credits a confirmed pack order to `user` exactly once. Anything else adds nothing. */
	async creditPack(ledger: Ledger, user: string, order: Order): Promise<boolean> {
		if (order.kind !== 'pack' || !order.confirmed) return false;
		const { chainId, contract } = await this.network();
		if (
			order.product !== this.config.product ||
			typeof order.user !== 'string' ||
			order.user.toLowerCase() !== user ||
			order.chainId !== chainId ||
			!contract ||
			order.contract?.toLowerCase() !== contract.toLowerCase() ||
			!ADDRESS.test(order.payer ?? '') ||
			!ORDER_ID.test(order.orderId ?? '')
		) {
			throw new Problem(403, 'forbidden', 'This order is not for this product and account', {
				uncreditable: true
			});
		}
		if (!/^[1-9]\d{0,15}$/.test(order.credits ?? '') || BigInt(order.credits) > MAX_CREDITS) {
			throw new Problem(403, 'forbidden', 'This order’s credits are out of range', {
				uncreditable: true
			});
		}
		return ledger.creditReceipt({
			chainId: order.chainId,
			contract: order.contract,
			payer: order.payer,
			orderId: order.orderId,
			user,
			item: order.item,
			credits: order.credits
		});
	}

	/**
	 * Finds every order with `user` as beneficiary (oldest first) and credits
	 * its packs once: recovers payments whose checkout result never arrived and
	 * x402 purchases, which have no callback. Returns how many are still
	 * confirming.
	 */
	async syncPacks(
		ledger: Ledger,
		user: string,
		{ force = false } = {}
	): Promise<{ pending: number | null }> {
		const now = this.#now();
		const last = this.#synced.get(user);
		// Inside the throttle nothing was asked: how many are confirming is unknown.
		if (!force && last !== undefined && now - last < SYNC_EVERY) return { pending: null };
		if (this.#synced.size > 10_000) this.#synced.clear();
		this.#synced.set(user, now);
		let next = await ledger.ordersSeen(user);
		let offset = next;
		let pending = 0;
		for (let pages = 0; pages < 10; pages++) {
			const page = await this.get<{ total: string; nextOffset: string; orders: Order[] }>(
				'/v1/orders',
				{ product: this.config.product, user, offset, limit: 100 }
			);
			if (!Array.isArray(page.orders)) throw new Problem(503, 'upstream', 'Unexpected orders');
			for (const [i, order] of page.orders.entries()) {
				if (!order.confirmed) pending++;
				else {
					try {
						await this.creditPack(ledger, user, order);
					} catch (error) {
						// One order that can never be credited (another network or contract, a
						// credit count out of range) must not block every later one: skip it.
						if (!(error instanceof Problem && error.details.uncreditable)) throw error;
						console.warn(`[sub3] order ${order.orderId} skipped: ${error.message}`);
					}
				}
				if (order.confirmed && next === offset + i) next++;
			}
			offset = Number(page.nextOffset);
			if (!page.orders.length || !(offset < Number(page.total))) break;
		}
		await ledger.setOrdersSeen(user, next);
		return { pending };
	}

	/**
	 * After a checkout result: never trust it, look the order up. `pending`
	 * until sub3 shows it confirmed; refreshes the cached access either way.
	 */
	async afterCheckout(
		ledger: Ledger,
		user: string,
		{ payer, orderId }: { payer: string; orderId: string }
	): Promise<{ pending: boolean }> {
		if (!ADDRESS.test(payer) || !ORDER_ID.test(orderId)) {
			throw new Problem(400, 'invalid_request', 'Invalid order');
		}
		const order = await this.get<Order>(`/v1/orders/${payer}/${orderId}`).catch((error) => {
			if (error instanceof Problem && error.status === 404) return null; // not visible yet
			throw error;
		});
		if (order && (order.user?.toLowerCase() !== user || order.product !== this.config.product)) {
			throw new Problem(403, 'forbidden', 'This order is not for this product and account');
		}
		if (order?.confirmed) await this.creditPack(ledger, user, order);
		await this.access(user, { fresh: true });
		return { pending: !order?.confirmed };
	}
}

const clients = new Map<string, Sub3>();

/** One client per configuration and isolate, so the access and key caches are shared. */
export function sub3For(config: Sub3Config): Sub3 {
	const key = JSON.stringify(config);
	let client = clients.get(key);
	if (!client) {
		client = new Sub3(config);
		clients.set(key, client);
	}
	return client;
}
