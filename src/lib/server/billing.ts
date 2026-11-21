/**
 * Who is calling and what they pay, for every paid endpoint.
 *
 * - Fails closed: an unconfigured deployment answers 503 `not_configured`
 *   on paid endpoints, never serves them free by accident.
 * - `ELUME_BILLING=off` (local development only): one fixed identity, every
 *   call free and labelled `charged.kind: "free"`.
 * - Otherwise: a sub3 session token, `GET /v1/access` for the tier, and the
 *   ledger for allowance and credits. A charge is reserved before the run
 *   and settled after it: kept when a report is returned, given back when the
 *   run fails. When the balance is short, packs paid elsewhere are credited
 *   first (sub3's `charge` pattern), and only then is it a 402 with links.
 */
import { Ledger, chargedOf, type Charge, type SqlDb } from './ledger.ts';
import { DEV_USER, METERS, type Meter } from './pricing.ts';
import { Problem } from './problem.ts';
import {
	billingOf,
	entitlements,
	sub3For,
	type Billing,
	type ElumeEnv,
	type Entitlements,
	type Sub3
} from './sub3.ts';

export interface Caller {
	billing: Billing;
	user: string;
	sub3: Sub3 | null;
	ledger: Ledger | null;
}

export interface CallerDeps {
	/** Treat as development (vite dev): `ELUME_BILLING=off` is honoured. */
	dev: boolean;
	sub3?: Sub3;
	ledger?: Ledger;
	now?: () => number;
}

/** The ledger's scope: one database per sub3 environment and product. */
export const scopeOf = (config: { site: string; product: string }) =>
	`${config.site} ${config.product}`;

export function notConfigured(reason: string): Problem {
	return new Problem(503, 'not_configured', 'Paid access is not configured on this server', {
		reason
	});
}

/** Identifies the caller of a paid endpoint, or throws 401/503. */
export async function callerOf(
	request: Request,
	env: ElumeEnv,
	token: string | null,
	deps: CallerDeps
): Promise<Caller> {
	const billing = billingOf(env, { host: new URL(request.url).host, dev: deps.dev });
	if (billing.mode === 'unconfigured') throw notConfigured(billing.reason);
	if (billing.mode === 'off') return { billing, user: DEV_USER, sub3: null, ledger: null };
	if (!token) {
		throw new Problem(401, 'sign_in', 'Sign in with sub3 and send the session token as a Bearer', {
			signIn: `${billing.config.site}/login`
		});
	}
	const sub3 = deps.sub3 ?? sub3For(billing.config);
	const user = await sub3.verifySession(token, new URL(request.url).origin);
	const ledger =
		deps.ledger ?? new Ledger(env.DB as SqlDb, scopeOf(billing.config), deps.now ?? Date.now);
	return { billing, user, sub3, ledger };
}

/** A reserved charge, settled once with `keep` (optionally giving some meters back) or `refund`. */
export interface Ticket {
	readonly id: string;
	readonly meters: Meter[];
	/** Where one meter's part was paid from (null: free, or not part of this run). */
	sourceOf(meter: Meter): { kind: 'allowance' | 'credits'; amount: number } | null;
	/** Keeps the charge, minus `giveBack`; returns what the API reports as `charged`. */
	keep(giveBack?: Meter[]): Promise<Charged>;
	/** Gives everything back (the run failed). */
	refund(): Promise<void>;
}

export type Charged =
	| { kind: 'free'; amount: 0; remaining: null; reason?: 'nothing_to_add' }
	| ReturnType<typeof chargedOf>;

const FREE: Charged = { kind: 'free', amount: 0, remaining: null };

export interface ChargeOptions {
	meters: Meter[];
	/** The caller's Idempotency-Key, or null for a fresh one. */
	key: string | null;
	fingerprint: string;
	now?: () => number;
	/** Keeps settlement running if the request is cancelled (Workers' `waitUntil`). */
	waitUntil?: (promise: Promise<unknown>) => void;
}

/** A reservation older than this whose settlement was lost is refunded on the next request. */
export const STALE_RESERVATION_MS = 3 * 60_000;

/** Reserves what a run costs. Throws 402 (with links), 409 or 503. */
export async function reserve(caller: Caller, options: ChargeOptions): Promise<Ticket> {
	const { meters } = options;
	const id = options.key ?? crypto.randomUUID();
	if (!caller.sub3 || !caller.ledger) {
		return { id, meters, sourceOf: () => null, keep: async () => FREE, refund: async () => {} };
	}
	const { sub3, ledger, user } = caller;
	const now = options.now ?? Date.now;
	// Lost settlements are refunded first, beside the (cached) access read.
	const [access] = await Promise.all([
		sub3.access(user),
		ledger.sweepStale(user, now() - STALE_RESERVATION_MS)
	]);
	const can = entitlements(access, Math.floor(now() / 1000));
	const request = {
		user,
		id,
		fingerprint: options.fingerprint,
		meters,
		cycle: can.cycle,
		quota: can.quota
	};

	const take = async () => {
		let reservation = await ledger.reserve(request);
		if (!reservation.fresh && reservation.state === 'refunded') {
			// The run under this key failed and was refunded: a retry is a new charge.
			await ledger.forgetRefunded(user, id);
			reservation = await ledger.reserve(request);
		}
		if (!reservation.fresh) {
			throw new Problem(
				409,
				'conflict',
				reservation.state === 'reserved'
					? 'A run with this Idempotency-Key is still in progress'
					: 'A run with this Idempotency-Key already completed and was charged once; its result is not kept. Send a new key to run again'
			);
		}
		return reservation.charge;
	};

	let charge: Charge;
	try {
		charge = await take();
	} catch (error) {
		if (!(error instanceof Problem) || error.status !== 402) throw error;
		// Packs paid outside this request (an agent's x402 purchase, another device)
		// are credited first, so a caller who has just paid is served on the retry.
		// Forced: a 402 is never answered from an unchecked state.
		const { pending } = await sub3.syncPacks(ledger, user, { force: true });
		try {
			charge = await take();
		} catch (again) {
			if (!(again instanceof Problem) || again.status !== 402) throw again;
			throw await paymentRequired(caller, can, again, pending ?? 0);
		}
	}

	// Settled only once `finish` succeeded: if it fails, a later refund() tries
	// again, and a reservation nobody settles is refunded by the next sweep.
	let settled = false;
	const settle = async (giveBack: Meter[]) => {
		if (settled) throw new Error('a charge is settled once');
		const finishing = ledger.finish(user, id, giveBack);
		options.waitUntil?.(finishing.catch(() => {}));
		await finishing;
		settled = true;
	};
	return {
		id,
		meters,
		sourceOf(meter) {
			if (charge.credits[meter]) return { kind: 'credits', amount: charge.credits[meter] };
			if (charge.allowance[meter]) return { kind: 'allowance', amount: charge.allowance[meter] };
			return null;
		},
		async keep(giveBack = []) {
			await settle(giveBack.filter((m) => meters.includes(m)));
			const kept: Charge = {
				allowance: { inspect: 0, explain: 0 },
				credits: { inspect: 0, explain: 0 }
			};
			for (const meter of METERS) {
				if (giveBack.includes(meter)) continue;
				kept.allowance[meter] = charge.allowance[meter];
				kept.credits[meter] = charge.credits[meter];
			}
			const after = await ledger.balances(user, can.cycle, can.quota);
			return chargedOf(kept, after);
		},
		async refund() {
			await settle([...METERS]);
		}
	};
}

/** The 402: what is missing and where to buy it (sub3's purchase links). */
async function paymentRequired(
	caller: Caller,
	can: Entitlements,
	shortfall: Problem,
	pending: number
): Promise<Problem> {
	const sub3 = caller.sub3!;
	const [purchase, items] = await Promise.all([sub3.purchaseLinks(caller.user), sub3.items()]);
	// For a person: sub3's hosted checkout (tiers only when not a member yet).
	const subscribe = can.member
		? []
		: items
				.filter((item) => item.kind === 'tier')
				.map((item) => ({
					item: item.key,
					name: item.name,
					price: item.price,
					url: sub3.checkoutUrl(item.key, caller.user)
				}));
	const checkout = items
		.filter((item) => item.kind === 'pack')
		.map((item) => ({
			item: item.key,
			name: item.name,
			price: item.price,
			credits: item.credits,
			url: sub3.checkoutUrl(item.key, caller.user)
		}));
	return new Problem(
		402,
		'payment_required',
		pending > 0
			? 'Not enough credits; a payment is still confirming: wait and retry, do not pay again'
			: purchase.length
				? 'Not enough credits: buy a pack (GET a purchase url with an x402 client) and retry'
				: 'Not enough credits: buy a pack or subscribe at sub3 checkout and retry',
		{ ...shortfall.details, pending, purchase, checkout, subscribe }
	);
}
