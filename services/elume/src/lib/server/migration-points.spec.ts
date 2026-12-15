// migrations/0008_points.sql: the two meters become one balance of points, on a
// database that has rows under 0001–0007 and on a fresh one, losing nothing a
// test account holds. Pack credits of an account without a plan stay, frozen.
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { Ledger, type SqlDb, type SqlStatement } from './ledger.ts';

const MIGRATIONS = new URL('../../../migrations/', import.meta.url);
const files = readdirSync(MIGRATIONS)
	.filter((f) => f.endsWith('.sql'))
	.sort();
const sql = (file: string) => readFileSync(new URL(file, MIGRATIONS), 'utf8');

/** A D1-like wrapper over an existing node:sqlite database. */
function wrap(db: DatabaseSync): SqlDb {
	const statement = (text: string, args: unknown[] = []): SqlStatement & { exec(): unknown } => ({
		bind: (...values: unknown[]) => statement(text, values),
		first: async <T>() => (db.prepare(text).get(...(args as never[])) ?? null) as T | null,
		all: async <T>() => ({ results: db.prepare(text).all(...(args as never[])) as T[] }),
		run: async () => ({
			meta: { changes: Number(db.prepare(text).run(...(args as never[])).changes) }
		}),
		exec: () => ({ meta: { changes: Number(db.prepare(text).run(...(args as never[])).changes) } })
	});
	return {
		prepare: (text) => statement(text),
		async batch(statements) {
			db.exec('BEGIN IMMEDIATE');
			try {
				const results = statements.map((s) => (s as ReturnType<typeof statement>).exec());
				db.exec('COMMIT');
				return results;
			} catch (error) {
				db.exec('ROLLBACK');
				throw error;
			}
		}
	};
}

const MEMBER = `0x${'a1'.repeat(20)}`;
const LAPSED = `0x${'b2'.repeat(20)}`;
const CYCLE = `0x${'c1'.repeat(32)}`;
const SCOPE = 'test elume/app';

describe('migration 0008 (points)', () => {
	it('is the next migration after 0007', () => {
		// (0009_ai_results.sql came after it: the AI layer's per-account result cache.)
		expect(
			files.slice(files.indexOf('0007_ai_run_reason.sql'), files.indexOf('0008_points.sql') + 1)
		).toEqual(['0007_ai_run_reason.sql', '0008_points.sql']);
	});

	it('converts old rows: credits become points, explanations used become plan points used, reservations are refunded', async () => {
		const db = new DatabaseSync(':memory:');
		for (const file of files.filter((f) => f < '0008')) db.exec(sql(file));
		// Rows as the two-meter ledger wrote them.
		db.exec(`
			INSERT INTO scope (id, value) VALUES (1, '${SCOPE}');
			INSERT INTO credits (user, balance) VALUES ('${MEMBER}', 97), ('${LAPSED}', 40);
			INSERT INTO usage (user, cycle, meter, used, quota) VALUES
				('${MEMBER}', '${CYCLE}', 'explain', 7, 300),
				('${MEMBER}', '${CYCLE}', 'inspect', 21, 1000),
				('${LAPSED}', '${CYCLE}', 'inspect', 3, 1000);
			INSERT INTO operations (user, id, fingerprint, cycle, inspect_allowance, inspect_credits,
				explain_allowance, explain_credits, state, created_at, finished_at) VALUES
				('${MEMBER}', 'done-0001', 'fp', '${CYCLE}', 1, 0, 1, 0, 'done', 1, 2),
				('${MEMBER}', 'paid-0001', 'fp', NULL, 0, 1, 0, 2, 'done', 3, 4),
				-- still reserved: one explanation from the allowance, one inspection from credits
				('${MEMBER}', 'live-0001', 'fp', '${CYCLE}', 0, 1, 1, 0, 'reserved', 5, NULL);
		`);
		db.exec(sql('0008_points.sql'));

		// 1 old credit = 1 point; the reservation's credit is given back (97 + 1).
		const credits = db.prepare('SELECT user, balance FROM credits ORDER BY user').all();
		expect(credits).toEqual([
			{ user: MEMBER, balance: 98 },
			{ user: LAPSED, balance: 40 }
		]);
		// The cycle's explanations used (7, minus the refunded reservation's 1) are its plan points used.
		expect(db.prepare('SELECT user, cycle, used, quota FROM plan_points').all()).toEqual([
			{ user: MEMBER, cycle: CYCLE, used: 6, quota: 300 }
		]);
		// The old per-meter table is gone; history is kept under the new columns.
		expect(
			db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'usage'`).all()
		).toEqual([]);
		const ops = db
			.prepare(
				'SELECT id, state, from_plan, from_pack, request_key FROM operations ORDER BY created_at'
			)
			.all();
		expect(ops).toEqual([
			{ id: 'done-0001', state: 'done', from_plan: 2, from_pack: 0, request_key: null },
			{ id: 'paid-0001', state: 'done', from_plan: 0, from_pack: 3, request_key: null },
			{ id: 'live-0001', state: 'refunded', from_plan: 0, from_pack: 0, request_key: null }
		]);

		// The ledger reads it as one balance.
		const ledger = new Ledger(wrap(db), SCOPE);
		expect(await ledger.balances(MEMBER, CYCLE, 300, true)).toEqual({
			left: 294 + 98,
			plan: { left: 294, used: 6, quota: 300 },
			pack: 98,
			frozen: 0
		});
		// An account without a plan keeps its pack points, frozen, not deleted.
		expect(await ledger.balances(LAPSED, null, 0, false)).toEqual({
			left: 0,
			plan: null,
			pack: 40,
			frozen: 40
		});
		// Spending works on the converted database.
		expect(
			await ledger.reserve({
				user: MEMBER,
				id: 'new-00001',
				fingerprint: 'fp',
				member: true,
				cycle: CYCLE,
				quota: 300,
				requestKey: 'req'
			})
		).toEqual({ kind: 'charged', charge: { plan: 1, pack: 0 } });
	});

	it('applies cleanly on a fresh database (every migration in order)', async () => {
		const db = new DatabaseSync(':memory:');
		for (const file of files) db.exec(sql(file));
		const columns = db
			.prepare(`SELECT name FROM pragma_table_info('operations')`)
			.all()
			.map((r) => (r as { name: string }).name);
		expect(columns).toEqual(
			expect.arrayContaining(['from_plan', 'from_pack', 'request_key', 'state'])
		);
		expect(columns).not.toContain('explain_credits');
		const ledger = new Ledger(wrap(db), SCOPE);
		expect(await ledger.balances(MEMBER, CYCLE, 300, true)).toEqual({
			left: 300,
			plan: { left: 300, used: 0, quota: 300 },
			pack: 0,
			frozen: 0
		});
		// A receipt is still credited by the 0001 trigger.
		await ledger.creditReceipt({
			chainId: 1,
			contract: `0x${'01'.repeat(20)}`,
			payer: MEMBER,
			orderId: `0x${'0'.repeat(63)}1`,
			user: MEMBER,
			item: 'credits',
			credits: '100'
		});
		expect((await ledger.balances(MEMBER, null, 0, false)).frozen).toBe(100);
	});
});
