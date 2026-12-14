/**
 * elume's billing ledger on D1 (migrations/0001_ledger.sql, 0008_points.sql):
 * pack points (table `credits`), receipts credited once, plan points per sub3
 * cycle, and the charge of each run, in one unit: the point.
 *
 * D1 has no interactive transactions; a `batch` is one. Every change here is
 * one batch whose statements are guarded in SQL (CHECK constraints, `WHERE
 * state = 'reserved'`), so a race can make a batch fail but never overspend,
 * double-credit or double-refund. The pattern is sub3's (examples/node/
 * ledger.mjs: `creditOrder`, `reserve`, `finish`), rewritten for batches.
 */
import { POINTS_PER_REQUEST } from './pricing.ts';
import { Problem } from './problem.ts';

/** The part of D1's API the ledger uses (a `D1Database` satisfies it). */
export interface SqlStatement {
	bind(...values: unknown[]): SqlStatement;
	first<T = Record<string, unknown>>(): Promise<T | null>;
	all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
	run(): Promise<{ meta: { changes?: number } }>;
}
export interface SqlDb {
	prepare(sql: string): SqlStatement;
	batch(statements: SqlStatement[]): Promise<unknown[]>;
}

/** A confirmed pack order from sub3 (`GET /v1/orders`), already checked as ours. */
export interface PackReceipt {
	chainId: number;
	contract: string;
	payer: string;
	orderId: string;
	user: string;
	item: string;
	credits: string;
}

/** What a run needs: the account's plan and cycle, and which request it is. */
export interface ChargeRequest {
	user: string;
	/** Idempotency key: one charge per (user, id). */
	id: string;
	/** Identifies the request body, so a reused key for another request is refused. */
	fingerprint: string;
	/** An active plan: pack points may be spent (frozen otherwise). */
	member: boolean;
	/** sub3 `cycle.id` of an active plan with plan points, or null. */
	cycle: string | null;
	/** The cycle's plan points (0 without a cycle). */
	quota: number;
	/**
	 * The normalised request (`requestKeyOf`), when known before the run: a run of
	 * a request this account was charged for within `since` is free.
	 */
	requestKey?: string | null;
	/** Unix ms: a charge of the same request after this counts (now − SAME_REQUEST_MS). */
	since?: number;
	/** Points the run costs (default POINTS_PER_REQUEST). */
	points?: number;
}

/** Where a run's points came from. */
export interface Charge {
	plan: number;
	pack: number;
}

export type Reservation =
	| { kind: 'charged'; charge: Charge }
	/** The same request was charged to this account within the window: nothing is taken. */
	| { kind: 'repeat'; countedAt: number }
	/** This Idempotency-Key was used before: its first state. */
	| { kind: 'seen'; state: 'reserved' | 'done' | 'refunded'; finishedAt: number | null };

export interface Balances {
	/** Points that can be spent now: the cycle's plan points, plus pack points while a plan is active. */
	left: number;
	/** This cycle's plan points (they expire with the cycle), or null without one. */
	plan: { left: number; used: number; quota: number } | null;
	/** Pack points held (they never expire). */
	pack: number;
	/** Pack points that cannot be spent now: no active plan. Spendable again with one. */
	frozen: number;
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const isConstraint = (error: unknown) =>
	error instanceof Error && /constraint/i.test(`${error.message} ${String(error.cause ?? '')}`);

type OperationRow = {
	fingerprint: string;
	state: 'reserved' | 'done' | 'refunded';
	finished_at: number | null;
};

export class Ledger {
	readonly #db: SqlDb;
	readonly #scope: string;
	readonly #now: () => number;
	#scoped: Promise<void> | undefined;

	/**
	 * @param scope which sub3 environment and product this database bills for
	 *   (e.g. `https://sub3.dev/sandbox elume/app`); a database that already
	 *   belongs to another scope is refused.
	 */
	constructor(db: SqlDb, scope: string, now: () => number = () => Date.now()) {
		this.#db = db;
		this.#scope = scope;
		this.#now = now;
	}

	/** Checks, once, that this database bills for this environment and product. */
	ready(): Promise<void> {
		this.#scoped ??= (async () => {
			await this.#db
				.prepare('INSERT OR IGNORE INTO scope (id, value) VALUES (1, ?)')
				.bind(this.#scope)
				.run();
			const row = await this.#db.prepare('SELECT value FROM scope WHERE id = 1').first<{
				value: string;
			}>();
			if (row?.value !== this.#scope) {
				throw new Problem(
					503,
					'not_configured',
					'The billing database belongs to another sub3 environment or product'
				);
			}
		})().catch((error: unknown) => {
			this.#scoped = undefined;
			throw error instanceof Problem
				? error
				: new Problem(503, 'not_configured', 'The billing database is not ready', {
						reason: error instanceof Error ? error.message : String(error)
					});
		});
		return this.#scoped;
	}

	/**
	 * Adds a confirmed pack receipt's credits exactly once, keyed by
	 * (chainId, contract, payer, orderId). Returns true if credited now.
	 */
	async creditReceipt(receipt: PackReceipt): Promise<boolean> {
		await this.ready();
		if (!/^[1-9]\d*$/.test(receipt.credits) || BigInt(receipt.credits) > MAX_SAFE) {
			throw new Problem(503, 'upstream', 'Unexpected receipt from sub3');
		}
		const result = await this.#db
			.prepare(
				`INSERT INTO receipts (chain_id, contract, payer, order_id, user, item, credits, credited_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`
			)
			.bind(
				receipt.chainId,
				receipt.contract.toLowerCase(),
				receipt.payer.toLowerCase(),
				receipt.orderId.toLowerCase(),
				receipt.user.toLowerCase(),
				receipt.item,
				Number(receipt.credits),
				this.#now()
			)
			.run();
		return (result.meta.changes ?? 0) > 0;
	}

	async ordersSeen(user: string): Promise<number> {
		await this.ready();
		const row = await this.#db
			.prepare('SELECT next FROM cursors WHERE user = ?')
			.bind(user)
			.first<{ next: number }>();
		return row?.next ?? 0;
	}

	async setOrdersSeen(user: string, next: number): Promise<void> {
		await this.ready();
		await this.#db
			.prepare(
				'INSERT INTO cursors (user, next) VALUES (?, ?) ON CONFLICT (user) DO UPDATE SET next = excluded.next WHERE excluded.next > cursors.next'
			)
			.bind(user, next)
			.run();
	}

	/** What `user` can spend now; `member`: an active plan (pack points are frozen without one). */
	async balances(
		user: string,
		cycle: string | null,
		quota: number,
		member: boolean
	): Promise<Balances> {
		await this.ready();
		const credit = await this.#db
			.prepare('SELECT balance FROM credits WHERE user = ?')
			.bind(user)
			.first<{ balance: number }>();
		const pack = credit?.balance ?? 0;
		let plan: Balances['plan'] = null;
		if (cycle) {
			const row = await this.#db
				.prepare('SELECT used, quota FROM plan_points WHERE user = ? AND cycle = ?')
				.bind(user, cycle)
				.first<{ used: number; quota: number }>();
			// A cycle keeps the quota it started with.
			const limit = row?.quota ?? quota;
			const used = row?.used ?? 0;
			plan = { left: Math.max(0, limit - used), used, quota: limit };
		}
		const spendable = member ? pack : 0;
		return { left: (plan?.left ?? 0) + spendable, plan, pack, frozen: pack - spendable };
	}

	/**
	 * When `user` was last charged for `requestKey` after `since` (Unix ms), or
	 * null. Only a kept charge counts: a refunded run was never charged.
	 */
	async counted(user: string, requestKey: string, since: number): Promise<number | null> {
		await this.ready();
		const row = await this.#db
			.prepare(
				`SELECT created_at FROM operations WHERE user = ? AND request_key = ? AND state = 'done'
				AND from_plan + from_pack > 0 AND created_at > ? ORDER BY created_at DESC LIMIT 1`
			)
			.bind(user, requestKey, since)
			.first<{ created_at: number }>();
		return row?.created_at ?? null;
	}

	/**
	 * Takes what a run costs, in one batch: this cycle's plan points first, then
	 * pack points (only with an active plan). A key already used returns its
	 * first state; a request already charged within the window takes nothing.
	 * Throws a 402 `Problem` (`reason`: `no_points` or `no_plan`) when short.
	 */
	async reserve(request: ChargeRequest): Promise<Reservation> {
		await this.ready();
		const price = request.points ?? POINTS_PER_REQUEST;
		for (let attempt = 0; ; attempt++) {
			const old = await this.#operation(request.user, request.id);
			if (old) {
				if (old.fingerprint !== request.fingerprint) {
					throw new Problem(409, 'conflict', 'This Idempotency-Key was used for another request');
				}
				return { kind: 'seen', state: old.state, finishedAt: old.finished_at };
			}
			if (request.requestKey) {
				const at = await this.counted(request.user, request.requestKey, request.since ?? 0);
				if (at !== null) return { kind: 'repeat', countedAt: at };
			}
			const have = await this.balances(request.user, request.cycle, request.quota, request.member);
			const charge: Charge =
				have.plan && have.plan.left >= price
					? { plan: price, pack: 0 }
					: request.member && have.pack >= price
						? { plan: 0, pack: price }
						: { plan: 0, pack: 0 };
			if (!charge.plan && !charge.pack) {
				throw new Problem(
					402,
					'payment_required',
					request.member ? 'No points left' : 'No active plan',
					{
						reason: request.member ? 'no_points' : 'no_plan',
						needed: price,
						left: have.left,
						frozen: have.frozen
					}
				);
			}
			const statements: SqlStatement[] = [
				this.#db
					.prepare(
						`INSERT INTO operations (user, id, fingerprint, cycle, from_plan, from_pack, request_key, state, created_at)
						VALUES (?, ?, ?, ?, ?, ?, ?, 'reserved', ?)`
					)
					.bind(
						request.user,
						request.id,
						request.fingerprint,
						request.cycle,
						charge.plan,
						charge.pack,
						request.requestKey ?? null,
						this.#now()
					)
			];
			if (charge.plan) {
				statements.push(
					this.#db
						.prepare(
							'INSERT OR IGNORE INTO plan_points (user, cycle, used, quota) VALUES (?, ?, 0, ?)'
						)
						.bind(request.user, request.cycle, request.quota),
					this.#db
						.prepare('UPDATE plan_points SET used = used + ? WHERE user = ? AND cycle = ?')
						.bind(charge.plan, request.user, request.cycle)
				);
			}
			if (charge.pack) {
				statements.push(
					this.#db
						.prepare('UPDATE credits SET balance = balance - ? WHERE user = ?')
						.bind(charge.pack, request.user)
				);
			}
			try {
				await this.#db.batch(statements);
				return { kind: 'charged', charge };
			} catch (error) {
				// Another run took the last point, or used this key, meanwhile: read again.
				if (isConstraint(error) && attempt < 3) continue;
				throw error;
			}
		}
	}

	/**
	 * Records the outcome of a reserved run: kept (`done`, with the request it
	 * was, when known) or given back whole (`refunded`). Idempotent: only a
	 * `reserved` run changes, once.
	 */
	async finish(
		user: string,
		id: string,
		{ refund = false, requestKey = null }: { refund?: boolean; requestKey?: string | null } = {}
	): Promise<boolean> {
		await this.ready();
		const key = [user, id];
		const reserved = `EXISTS (SELECT 1 FROM operations WHERE user = ? AND id = ? AND state = 'reserved'`;
		const statements: SqlStatement[] = [];
		if (refund) {
			statements.push(
				this.#db
					.prepare(
						`UPDATE credits SET balance = balance + (SELECT from_pack FROM operations WHERE user = ? AND id = ?)
						WHERE user = ? AND ${reserved} AND from_pack > 0)`
					)
					.bind(...key, user, ...key),
				this.#db
					.prepare(
						`UPDATE plan_points SET used = used - (SELECT from_plan FROM operations WHERE user = ? AND id = ?)
						WHERE user = ? AND cycle = (SELECT cycle FROM operations WHERE user = ? AND id = ?)
						AND ${reserved} AND from_plan > 0)`
					)
					.bind(...key, user, ...key, ...key),
				this.#db
					.prepare(
						`UPDATE operations SET from_plan = 0, from_pack = 0 WHERE user = ? AND id = ? AND state = 'reserved'`
					)
					.bind(...key)
			);
		}
		statements.push(
			this.#db
				.prepare(
					`UPDATE operations SET state = ?, finished_at = ?, request_key = COALESCE(?, request_key)
					WHERE user = ? AND id = ? AND state = 'reserved'`
				)
				.bind(refund ? 'refunded' : 'done', this.#now(), refund ? null : requestKey, ...key)
		);
		const results = (await this.#db.batch(statements)) as { meta?: { changes?: number } }[];
		return (results.at(-1)?.meta?.changes ?? 0) > 0;
	}

	/**
	 * Refunds every run of `user` still `reserved` that started before
	 * `before` (Unix ms): a run whose settlement was lost (the request was
	 * cancelled, D1 failed) must not keep the charge. Called lazily on the
	 * user's next paid request. Returns how many were refunded.
	 */
	async sweepStale(user: string, before: number): Promise<number> {
		await this.ready();
		const { results } = await this.#db
			.prepare(
				`SELECT id FROM operations WHERE user = ? AND state = 'reserved' AND created_at < ? LIMIT 20`
			)
			.bind(user, before)
			.all<{ id: string }>();
		let refunded = 0;
		for (const { id } of results) if (await this.finish(user, id, { refund: true })) refunded++;
		if (refunded) console.warn(`[ledger] refunded ${refunded} stale reservation(s)`);
		return refunded;
	}

	/**
	 * Takes the lock `name` of `user` for `ttlMs`, unless someone else holds
	 * it and it has not expired. Returns false when it is held.
	 */
	async acquire(user: string, name: string, holder: string, ttlMs: number): Promise<boolean> {
		await this.ready();
		const now = this.#now();
		const [, inserted] = (await this.#db.batch([
			this.#db
				.prepare('DELETE FROM locks WHERE user = ? AND name = ? AND until < ?')
				.bind(user, name, now),
			this.#db
				.prepare(
					'INSERT INTO locks (user, name, holder, until) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING'
				)
				.bind(user, name, holder, now + ttlMs)
		])) as { meta?: { changes?: number } }[];
		return (inserted?.meta?.changes ?? 0) > 0;
	}

	/** When the lock someone holds runs out (Unix ms), or null when none is held. */
	async lockedUntil(user: string, name: string): Promise<number | null> {
		await this.ready();
		const row = await this.#db
			.prepare('SELECT until FROM locks WHERE user = ? AND name = ? AND until >= ?')
			.bind(user, name, this.#now())
			.first<{ until: number }>();
		return row?.until ?? null;
	}

	/**
	 * The lock `name` is still `holder`'s: nobody took it over and released or kept it since, even
	 * if it ran out meanwhile (then nobody asked for it). Extended to `ttlMs` from now when it is;
	 * false when it is not (another holder runs, or ran, in its place).
	 */
	async renew(user: string, name: string, holder: string, ttlMs: number): Promise<boolean> {
		await this.ready();
		const { meta } = await this.#db
			.prepare('UPDATE locks SET until = ? WHERE user = ? AND name = ? AND holder = ?')
			.bind(this.#now() + ttlMs, user, name, holder)
			.run();
		return (meta?.changes ?? 0) > 0;
	}

	async release(user: string, name: string, holder: string): Promise<void> {
		await this.ready();
		await this.#db
			.prepare('DELETE FROM locks WHERE user = ? AND name = ? AND holder = ?')
			.bind(user, name, holder)
			.run();
	}

	/** Forgets a refunded run so its key can be charged again on a retry. */
	async forgetRefunded(user: string, id: string): Promise<void> {
		await this.ready();
		await this.#db
			.prepare(`DELETE FROM operations WHERE user = ? AND id = ? AND state = 'refunded'`)
			.bind(user, id)
			.run();
	}

	async #operation(user: string, id: string): Promise<OperationRow | null> {
		return this.#db
			.prepare('SELECT fingerprint, state, finished_at FROM operations WHERE user = ? AND id = ?')
			.bind(user, id)
			.first<OperationRow>();
	}
}

/** What a kept charge took, as the API reports it (`charged`). */
export function chargedOf(charge: Charge, after: Balances) {
	return {
		/** Where the point came from: this cycle's plan points, or pack points. */
		kind: charge.plan > 0 ? ('plan' as const) : ('pack' as const),
		/** Points this run took (POINTS_PER_REQUEST). */
		points: charge.plan + charge.pack,
		/** Points that can be spent now, after it. */
		left: after.left,
		/** Pack points that cannot be spent now (no active plan). */
		frozen: after.frozen
	};
}
