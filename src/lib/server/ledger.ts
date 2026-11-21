/**
 * elume's billing ledger on D1 (migrations/0001_ledger.sql): purchased
 * credits, receipts credited once, allowance per sub3 cycle, and the charge
 * of each run.
 *
 * D1 has no interactive transactions; a `batch` is one. Every change here is
 * one batch whose statements are guarded in SQL (CHECK constraints, `WHERE
 * state = 'reserved'`), so a race can make a batch fail but never overspend,
 * double-credit or double-refund. The pattern is sub3's (examples/node/
 * ledger.mjs: `creditOrder`, `reserve`, `finish`), rewritten for batches.
 */
import { METERS, PRICE, type Meter } from './pricing.ts';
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

/** What a run needs: which meters, and the member's cycle and quota if any. */
export interface ChargeRequest {
	user: string;
	/** Idempotency key: one charge per (user, id). */
	id: string;
	/** Identifies the request, so a reused key for another request is refused. */
	fingerprint: string;
	meters: Meter[];
	/** sub3 `cycle.id` of an active tier, or null. */
	cycle: string | null;
	/** The cycle's quota per meter (0 or absent: none). */
	quota: Partial<Record<Meter, number>>;
}

export interface Charge {
	allowance: Record<Meter, number>;
	credits: Record<Meter, number>;
}

export type Reservation =
	| { fresh: true; charge: Charge }
	| { fresh: false; state: 'reserved' | 'done' | 'refunded'; finishedAt: number | null };

export interface Balances {
	credits: number;
	/** Allowance left in the cycle per meter, or null without a cycle. */
	allowance: Record<Meter, number> | null;
	used: Record<Meter, number> | null;
}

const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);
const isConstraint = (error: unknown) =>
	error instanceof Error && /constraint/i.test(`${error.message} ${String(error.cause ?? '')}`);

/** The column names of one meter, from a fixed list (never from input). */
const COLUMNS: Record<Meter, { allowance: string; credits: string }> = {
	inspect: { allowance: 'inspect_allowance', credits: 'inspect_credits' },
	explain: { allowance: 'explain_allowance', credits: 'explain_credits' }
};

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

	async balances(
		user: string,
		cycle: string | null,
		quota: Partial<Record<Meter, number>>
	): Promise<Balances> {
		await this.ready();
		const credit = await this.#db
			.prepare('SELECT balance FROM credits WHERE user = ?')
			.bind(user)
			.first<{ balance: number }>();
		if (!cycle) return { credits: credit?.balance ?? 0, allowance: null, used: null };
		const { results } = await this.#db
			.prepare('SELECT meter, used, quota FROM usage WHERE user = ? AND cycle = ?')
			.bind(user, cycle)
			.all<{ meter: Meter; used: number; quota: number }>();
		const used = { inspect: 0, explain: 0 };
		// A cycle keeps the quota it started with.
		const limit = { inspect: quota.inspect ?? 0, explain: quota.explain ?? 0 };
		for (const row of results) {
			if (!(row.meter in used)) continue;
			used[row.meter] = row.used;
			limit[row.meter] = row.quota;
		}
		const allowance = {
			inspect: Math.max(0, limit.inspect - used.inspect),
			explain: Math.max(0, limit.explain - used.explain)
		};
		return { credits: credit?.balance ?? 0, allowance, used };
	}

	/**
	 * Takes what a run costs, in one batch: this cycle's allowance first, then
	 * purchased credits. A key already used returns its first state instead of
	 * charging again. Throws a 402 `Problem` when the balance is short.
	 */
	async reserve(request: ChargeRequest): Promise<Reservation> {
		await this.ready();
		for (let attempt = 0; ; attempt++) {
			const old = await this.#operation(request.user, request.id);
			if (old) {
				if (old.fingerprint !== request.fingerprint) {
					throw new Problem(409, 'conflict', 'This Idempotency-Key was used for another request');
				}
				return { fresh: false, state: old.state, finishedAt: old.finished_at };
			}
			const have = await this.balances(request.user, request.cycle, request.quota);
			const charge: Charge = {
				allowance: { inspect: 0, explain: 0 },
				credits: { inspect: 0, explain: 0 }
			};
			for (const meter of request.meters) {
				if (request.cycle && have.allowance && have.allowance[meter] >= 1)
					charge.allowance[meter] = 1;
				else charge.credits[meter] = PRICE[meter];
			}
			const needed = charge.credits.inspect + charge.credits.explain;
			if (needed > have.credits) {
				throw new Problem(402, 'payment_required', 'Not enough credits: buy a pack to continue', {
					needed,
					credits: have.credits
				});
			}
			const statements: SqlStatement[] = [
				this.#db
					.prepare(
						`INSERT INTO operations (user, id, fingerprint, cycle, inspect_allowance, inspect_credits,
						explain_allowance, explain_credits, state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'reserved', ?)`
					)
					.bind(
						request.user,
						request.id,
						request.fingerprint,
						request.cycle,
						charge.allowance.inspect,
						charge.credits.inspect,
						charge.allowance.explain,
						charge.credits.explain,
						this.#now()
					)
			];
			for (const meter of METERS) {
				if (!charge.allowance[meter]) continue;
				statements.push(
					this.#db
						.prepare(
							'INSERT OR IGNORE INTO usage (user, cycle, meter, used, quota) VALUES (?, ?, ?, 0, ?)'
						)
						.bind(request.user, request.cycle, meter, request.quota[meter] ?? 0),
					this.#db
						.prepare('UPDATE usage SET used = used + 1 WHERE user = ? AND cycle = ? AND meter = ?')
						.bind(request.user, request.cycle, meter)
				);
			}
			if (needed > 0) {
				statements.push(
					this.#db
						.prepare('UPDATE credits SET balance = balance - ? WHERE user = ?')
						.bind(needed, request.user)
				);
			}
			try {
				await this.#db.batch(statements);
				return { fresh: true, charge };
			} catch (error) {
				// Another run took the last unit, or used this key, meanwhile: read again.
				if (isConstraint(error) && attempt < 3) continue;
				throw error;
			}
		}
	}

	/**
	 * Records the outcome of a reserved run. `refund` lists the meters to give
	 * back (all of them for a failed run, `explain` alone when only the
	 * explanation failed); the rest is kept. Idempotent: only a `reserved` run
	 * changes, once.
	 */
	async finish(user: string, id: string, refund: Meter[] = []): Promise<boolean> {
		await this.ready();
		const key = [user, id];
		const reserved = 'SELECT 1 FROM operations WHERE user = ? AND id = ? AND state = ?';
		const statements: SqlStatement[] = [];
		for (const meter of new Set(refund)) {
			const { allowance, credits } = COLUMNS[meter];
			statements.push(
				this.#db
					.prepare(
						`UPDATE credits SET balance = balance + (SELECT ${credits} FROM operations WHERE user = ? AND id = ?)
						WHERE user = ? AND EXISTS (${reserved} AND ${credits} > 0)`
					)
					.bind(...key, user, ...key, 'reserved'),
				this.#db
					.prepare(
						`UPDATE usage SET used = used - (SELECT ${allowance} FROM operations WHERE user = ? AND id = ?)
						WHERE user = ? AND meter = ? AND cycle = (SELECT cycle FROM operations WHERE user = ? AND id = ?)
						AND EXISTS (${reserved} AND ${allowance} > 0)`
					)
					.bind(...key, user, meter, ...key, ...key, 'reserved'),
				this.#db
					.prepare(
						`UPDATE operations SET ${allowance} = 0, ${credits} = 0 WHERE user = ? AND id = ? AND state = 'reserved'`
					)
					.bind(...key)
			);
		}
		const all = METERS.every((meter) => refund.includes(meter));
		statements.push(
			this.#db
				.prepare(
					`UPDATE operations SET state = ?, finished_at = ? WHERE user = ? AND id = ? AND state = 'reserved'`
				)
				.bind(all ? 'refunded' : 'done', this.#now(), ...key)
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
		for (const { id } of results) if (await this.finish(user, id, [...METERS])) refunded++;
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

/** What a charge took, as the API reports it. */
export function chargedOf(charge: Charge, after: Balances) {
	const credits = charge.credits.inspect + charge.credits.explain;
	const allowance = charge.allowance.inspect + charge.allowance.explain;
	const metered = METERS.filter((m) => charge.credits[m] || charge.allowance[m]);
	return {
		/** Where it was paid from: the cycle's allowance, credits, or both (`mixed`). */
		kind:
			credits > 0 && allowance > 0
				? ('mixed' as const)
				: credits > 0
					? ('credits' as const)
					: ('allowance' as const),
		/** The run's price in credits (1, 2 or 3), wherever it was paid from. */
		amount: metered.reduce((sum, m) => sum + PRICE[m], 0),
		/** Credits taken from the balance. */
		credits,
		/** Allowance units taken from this cycle. */
		allowance,
		/** Credits left. */
		remaining: after.credits,
		allowanceRemaining: after.allowance
	};
}
