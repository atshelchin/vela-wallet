/**
 * Who is calling and what they pay, for every paid endpoint.
 *
 * - Fails closed: an unconfigured deployment answers 503 `not_configured`
 *   on paid endpoints, never serves them free by accident.
 * - `ELUME_BILLING=off` (local development only): one fixed identity, every
 *   call free and labelled `charged.kind: "free"`.
 * - Otherwise: a sub3 session token, `GET /v1/access` for the plan, and the
 *   ledger for points (pricing.ts: one request = 1 point; plan points first,
 *   then pack points, which only an active plan can spend). A charge is
 *   reserved before the run and settled after it: kept when the run produced
 *   what is paid for, given back when it did not. The same request charged to
 *   the account within 24 hours is not charged again. When the balance is
 *   short, packs paid elsewhere are credited first (sub3's `charge` pattern)
 *   and a plan bought meanwhile is read fresh; only then is it a 402 that says
 *   which (`no_points` or `no_plan`) and what to buy.
 */
import { Ledger, chargedOf, type Reservation, type SqlDb } from './ledger.ts';
import { DEV_USER, POINTS_PER_REQUEST, SAME_REQUEST_MS } from './pricing.ts';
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

/** A reserved charge, settled once with `keep` or `refund`. */
export interface Ticket {
	readonly id: string;
	/** Where the point was taken from; null: nothing taken (billing off, or the request was already counted). */
	readonly source: 'plan' | 'pack' | null;
	/** The same request was charged to this account within 24 hours (Unix ms of that charge), or null. */
	readonly repeat: number | null;
	/**
	 * Keeps the charge; returns what the API reports as `charged`. With
	 * `requestKey` (known only after the run, on the inspect route) a request
	 * already charged within the window gives this point back instead, unless
	 * `again` (a deliberate new run, `fresh`).
	 */
	keep(options?: { requestKey?: string | null; again?: boolean }): Promise<Charged>;
	/** Gives everything back (the run failed). */
	refund(): Promise<void>;
	/** Gives everything back and says why: what the API reports as `charged`. */
	free(reason: 'nothing_to_add' | 'nothing_produced'): Promise<Charged>;
}

/** What one run took, as the API reports it (`charged`, `meta.charged`). */
export type Charged =
	| ReturnType<typeof chargedOf>
	| {
			kind: 'free';
			points: 0;
			/**
			 * `already_counted`: the same request was charged to this account within 24 hours
			 * (`countedAt`); `nothing_to_add`: the explanation added nothing;
			 * `nothing_produced`: nothing passed the checks; `billing_off`: local development.
			 */
			reason: 'already_counted' | 'nothing_to_add' | 'nothing_produced' | 'billing_off';
			countedAt?: number;
			/** Points that can be spent now (null with billing off). */
			left: number | null;
			frozen?: number;
	  };

const OFF: Charged = { kind: 'free', points: 0, reason: 'billing_off', left: null };

export interface ChargeOptions {
	/** The caller's Idempotency-Key, or null for a fresh one. */
	key: string | null;
	fingerprint: string;
	/** The normalised request (`requestKeyOf`) when known before the run (the explain route). */
	requestKey?: string | null;
	/**
	 * A deliberate new run of a request (re-explain, `fresh`): charged even when the same request
	 * was counted within the window, so asking again is never free.
	 */
	again?: boolean;
	now?: () => number;
	/** Keeps settlement running if the request is cancelled (Workers' `waitUntil`). */
	waitUntil?: (promise: Promise<unknown>) => void;
}

/** A reservation older than this whose settlement was lost is refunded on the next request. */
export const STALE_RESERVATION_MS = 3 * 60_000;

/** Reserves what a run costs (1 point, or nothing for a repeat). Throws 402 (with links), 409 or 503. */
export async function reserve(caller: Caller, options: ChargeOptions): Promise<Ticket> {
	const id = options.key ?? crypto.randomUUID();
	if (!caller.sub3 || !caller.ledger) {
		return {
			id,
			source: null,
			repeat: null,
			keep: async () => OFF,
			refund: async () => {},
			free: async () => OFF
		};
	}
	const { sub3, ledger, user } = caller;
	const now = options.now ?? Date.now;
	// Lost settlements are refunded first, beside the (cached) access read.
	const [access] = await Promise.all([
		sub3.access(user),
		ledger.sweepStale(user, now() - STALE_RESERVATION_MS)
	]);
	let can = entitlements(access, Math.floor(now() / 1000));
	const requestOf = () => ({
		user,
		id,
		fingerprint: options.fingerprint,
		member: can.member,
		cycle: can.cycle,
		quota: can.quota,
		requestKey: options.requestKey ?? null,
		// Again: no earlier charge counts (nothing is newer than now).
		since: options.again ? now() : now() - SAME_REQUEST_MS,
		points: POINTS_PER_REQUEST
	});

	const take = async (): Promise<Exclude<Reservation, { kind: 'seen' }>> => {
		let reservation = await ledger.reserve(requestOf());
		if (reservation.kind === 'seen' && reservation.state === 'refunded') {
			// The run under this key failed and was refunded: a retry is a new charge.
			await ledger.forgetRefunded(user, id);
			reservation = await ledger.reserve(requestOf());
		}
		if (reservation.kind === 'seen') {
			throw new Problem(
				409,
				'conflict',
				reservation.state === 'reserved'
					? 'A run with this Idempotency-Key is still in progress'
					: 'A run with this Idempotency-Key already completed and was charged once; its result is not kept. Send a new key to run again'
			);
		}
		return reservation;
	};

	let reservation: Exclude<Reservation, { kind: 'seen' }>;
	try {
		reservation = await take();
	} catch (error) {
		if (!(error instanceof Problem) || error.status !== 402) throw error;
		// Packs paid outside this request (an agent's x402 purchase, another device)
		// are credited first, and a plan bought meanwhile is read fresh, so a caller
		// who has just paid is served on the retry. Forced: a 402 is never answered
		// from an unchecked state.
		const [{ pending }, fresh] = await Promise.all([
			sub3.syncPacks(ledger, user, { force: true }),
			sub3.access(user, { fresh: true })
		]);
		can = entitlements(fresh, Math.floor(now() / 1000));
		try {
			reservation = await take();
		} catch (again) {
			if (!(again instanceof Problem) || again.status !== 402) throw again;
			throw await paymentRequired(caller, can, again, pending ?? 0);
		}
	}

	const balance = () => ledger.balances(user, can.cycle, can.quota, can.member);
	if (reservation.kind === 'repeat') {
		const countedAt = reservation.countedAt;
		const said = async (): Promise<Charged> => {
			const after = await balance();
			return {
				kind: 'free',
				points: 0,
				reason: 'already_counted',
				countedAt,
				left: after.left,
				frozen: after.frozen
			};
		};
		return { id, source: null, repeat: countedAt, keep: said, refund: async () => {}, free: said };
	}

	const charge = reservation.charge;
	// Settled only once `finish` succeeded: if it fails, a later refund() tries
	// again, and a reservation nobody settles is refunded by the next sweep.
	let settled = false;
	const settle = async (how: { refund?: boolean; requestKey?: string | null }) => {
		if (settled) throw new Error('a charge is settled once');
		const finishing = ledger.finish(user, id, how);
		options.waitUntil?.(finishing.catch(() => {}));
		await finishing;
		settled = true;
	};
	const freeOf = async (
		reason: 'already_counted' | 'nothing_to_add' | 'nothing_produced',
		countedAt?: number
	): Promise<Charged> => {
		const after = await balance();
		return {
			kind: 'free',
			points: 0,
			reason,
			...(countedAt !== undefined && { countedAt }),
			left: after.left,
			frozen: after.frozen
		};
	};
	return {
		id,
		source: charge.plan > 0 ? 'plan' : 'pack',
		repeat: null,
		async keep({ requestKey = null, again = false } = {}) {
			// Again (`fresh`): a deliberate new run is charged even if the request was counted.
			if (requestKey && !options.requestKey && !again && !options.again) {
				// Known only now (after the inspection): the same request already counted is free.
				const at = await ledger.counted(user, requestKey, now() - SAME_REQUEST_MS);
				if (at !== null) {
					await settle({ refund: true });
					return freeOf('already_counted', at);
				}
			}
			await settle({ requestKey: requestKey ?? options.requestKey ?? null });
			return chargedOf(charge, await balance());
		},
		async refund() {
			await settle({ refund: true });
		},
		async free(reason) {
			await settle({ refund: true });
			return freeOf(reason);
		}
	};
}

/** The 402: why (no points left, or no active plan) and what to buy (sub3's links). */
async function paymentRequired(
	caller: Caller,
	can: Entitlements,
	shortfall: Problem,
	pending: number
): Promise<Problem> {
	const sub3 = caller.sub3!;
	const [links, items] = await Promise.all([sub3.purchaseLinks(caller.user), sub3.items()]);
	// A pack tops up a plan: without one, only the plan is offered (sub3's hosted checkout).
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
	const checkout = !can.member
		? []
		: items
				.filter((item) => item.kind === 'pack')
				.map((item) => ({
					item: item.key,
					name: item.name,
					price: item.price,
					points: item.credits,
					url: sub3.checkoutUrl(item.key, caller.user)
				}));
	const purchase = !can.member
		? []
		: links.map(({ credits, ...link }) => ({ ...link, points: credits }));
	const frozen = Number(shortfall.details.frozen ?? 0);
	const message =
		pending > 0
			? 'Not enough points; a payment is still confirming: wait and retry, do not pay again'
			: !can.member
				? `No active plan: points are spent with a plan (point packs top it up), so subscribe first at sub3 checkout and retry${frozen > 0 ? `; your ${frozen} pack points become usable again with a plan` : ''}`
				: purchase.length
					? 'No points left: buy a point pack (GET a purchase url with an x402 client) and retry, or wait for your plan’s next cycle'
					: 'No points left: buy a point pack at sub3 checkout and retry, or wait for your plan’s next cycle';
	return new Problem(402, 'payment_required', message, {
		...shortfall.details,
		reason: can.member ? 'no_points' : 'no_plan',
		pending,
		purchase,
		checkout,
		subscribe
	});
}
