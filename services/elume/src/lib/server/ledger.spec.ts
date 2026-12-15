// The D1 ledger over a real SQLite with the real migrations: receipts credited
// once, one point per request, spending atomic (plan points first, then pack
// points, which need an active plan), refunds exactly once, the same request
// counted once per account and 24 hours.
import { describe, expect, it } from 'vitest';
import { Ledger, chargedOf } from './ledger.ts';
import { Problem } from './problem.ts';
import { memoryDb } from './test-helpers.ts';

const ALICE = `0x${'aa'.repeat(20)}`;
const BOB = `0x${'bb'.repeat(20)}`;
const CYCLE = `0x${'c1'.repeat(32)}`;
const receipt = (orderId: string, credits = '100') => ({
	chainId: 5042002,
	contract: '0xAbC0000000000000000000000000000000000001',
	payer: ALICE.toUpperCase().replace('0X', '0x'),
	orderId,
	user: ALICE,
	item: 'credits',
	credits
});
const order = (n: number) => `0x${n.toString(16).padStart(64, '0')}`;
const DAY = 24 * 3_600_000;
/** A charge request: a member with a 2-point cycle by default. */
const charge = (
	id: string,
	over: Partial<{
		member: boolean;
		cycle: string | null;
		quota: number;
		requestKey: string | null;
		since: number;
		user: string;
	}> = {}
) => ({
	user: ALICE,
	id,
	fingerprint: `fp-${id}`,
	member: true,
	cycle: CYCLE as string | null,
	quota: 2,
	...over
});
const noPlan = { member: false, cycle: null, quota: 0 };

describe('Ledger', () => {
	it('credits a receipt exactly once, even when credited concurrently', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		expect(await ledger.creditReceipt(receipt(order(1)))).toBe(true);
		expect(await ledger.creditReceipt(receipt(order(1)))).toBe(false);
		// Same receipt, case differences in the key: still the same receipt.
		expect(
			await ledger.creditReceipt({
				...receipt(order(1)),
				contract: receipt(order(1)).contract.toLowerCase()
			})
		).toBe(false);
		const again = await Promise.all([1, 2, 3].map(() => ledger.creditReceipt(receipt(order(2)))));
		expect(again.filter(Boolean)).toHaveLength(1);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(200);
	});

	it('refuses a receipt sub3 should never send', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		for (const credits of ['0', '-1', '1.5', '9007199254740993', 'x']) {
			await expect(ledger.creditReceipt(receipt(order(9), credits))).rejects.toBeInstanceOf(
				Problem
			);
		}
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(0);
	});

	it('takes one point a request: plan points first, then pack points, then 402 no_points', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '1'));
		expect(await ledger.balances(ALICE, CYCLE, 2, true)).toEqual({
			left: 3,
			plan: { left: 2, used: 0, quota: 2 },
			pack: 1,
			frozen: 0
		});
		for (const id of ['run-0001', 'run-0002']) {
			expect(await ledger.reserve(charge(id))).toEqual({
				kind: 'charged',
				charge: { plan: 1, pack: 0 }
			});
		}
		expect(await ledger.reserve(charge('run-0003'))).toEqual({
			kind: 'charged',
			charge: { plan: 0, pack: 1 }
		});
		await expect(ledger.reserve(charge('run-0004'))).rejects.toMatchObject({
			status: 402,
			code: 'payment_required',
			details: { reason: 'no_points', needed: 1, left: 0, frozen: 0 }
		});
		expect(await ledger.balances(ALICE, CYCLE, 2, true)).toMatchObject({ left: 0, pack: 0 });
	});

	it('plan points expire with their cycle; pack points carry over', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '5'));
		await ledger.reserve(charge('run-0001'));
		await ledger.reserve(charge('run-0002'));
		expect(await ledger.balances(ALICE, CYCLE, 2, true)).toMatchObject({
			left: 5,
			plan: { left: 0 }
		});
		// The next cycle: a fresh allowance, nothing of the last one carried, pack points intact.
		const next = `0x${'c2'.repeat(32)}`;
		expect(await ledger.balances(ALICE, next, 2, true)).toEqual({
			left: 7,
			plan: { left: 2, used: 0, quota: 2 },
			pack: 5,
			frozen: 0
		});
		// A cycle keeps the quota it started with.
		await ledger.reserve(charge('run-0003', { cycle: next }));
		expect((await ledger.balances(ALICE, next, 300, true)).plan).toEqual({
			left: 1,
			used: 1,
			quota: 2
		});
	});

	it('freezes pack points without an active plan, and spends them again with one', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '4'));
		expect(await ledger.balances(ALICE, null, 0, false)).toEqual({
			left: 0,
			plan: null,
			pack: 4,
			frozen: 4
		});
		await expect(ledger.reserve(charge('run-0001', noPlan))).rejects.toMatchObject({
			status: 402,
			details: { reason: 'no_plan', left: 0, frozen: 4 }
		});
		// Frozen, not taken: the points are all still there.
		expect((await ledger.balances(ALICE, null, 0, false)).pack).toBe(4);
		// A plan again (its cycle has no points left here): the pack points spend.
		expect(
			await ledger.reserve(charge('run-0002', { member: true, cycle: null, quota: 0 }))
		).toEqual({ kind: 'charged', charge: { plan: 0, pack: 1 } });
		expect(await ledger.balances(ALICE, null, 0, true)).toMatchObject({ left: 3, frozen: 0 });
	});

	it('never lets two concurrent runs spend the same last point', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '1'));
		const results = await Promise.allSettled(
			['run-a-0001', 'run-b-0001', 'run-c-0001'].map((id) =>
				ledger.reserve(charge(id, { cycle: null, quota: 0 }))
			)
		);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(
			results
				.filter((r) => r.status === 'rejected')
				.map((r) => (r as PromiseRejectedResult).reason.status)
		).toEqual([402, 402]);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(0);
	});

	it('refunds a failed run exactly once, to where it came from', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '10'));
		await ledger.reserve(charge('run-0001')); // plan
		await ledger.reserve(charge('run-0002')); // plan
		await ledger.reserve(charge('run-0003')); // pack
		expect(await ledger.finish(ALICE, 'run-0002', { refund: true })).toBe(true);
		expect(await ledger.finish(ALICE, 'run-0002', { refund: true })).toBe(false);
		expect(await ledger.finish(ALICE, 'run-0003', { refund: true })).toBe(true);
		expect(await ledger.balances(ALICE, CYCLE, 2, true)).toEqual({
			left: 11,
			plan: { left: 1, used: 1, quota: 2 },
			pack: 10,
			frozen: 0
		});
		// Kept: a later refund changes nothing.
		await ledger.finish(ALICE, 'run-0001');
		await ledger.finish(ALICE, 'run-0001', { refund: true });
		expect((await ledger.balances(ALICE, CYCLE, 2, true)).plan?.used).toBe(1);
	});

	it('charges once per idempotency key and refuses a key reused for another request', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '10'));
		const pack = { cycle: null, quota: 0 };
		expect((await ledger.reserve(charge('key-00001', pack))).kind).toBe('charged');
		expect(await ledger.reserve(charge('key-00001', pack))).toMatchObject({
			kind: 'seen',
			state: 'reserved'
		});
		await expect(
			ledger.reserve({ ...charge('key-00001', pack), fingerprint: 'other' })
		).rejects.toMatchObject({ status: 409 });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(9);
	});

	describe('the same request, once per account and 24 hours', () => {
		const setup = async () => {
			let now = 1_800_000_000_000;
			const ledger = new Ledger(memoryDb(), 'test elume/app', () => now);
			await ledger.creditReceipt(receipt(order(1), '10'));
			await ledger.creditReceipt({ ...receipt(order(2), '10'), user: BOB });
			const ask = (id: string, key: string, user = ALICE) =>
				ledger.reserve(
					charge(id, { cycle: null, quota: 0, requestKey: key, since: now - DAY, user })
				);
			return { ledger, ask, advance: (ms: number) => (now += ms) };
		};

		it('is free for the same account, charged for another account or another request', async () => {
			const { ledger, ask, advance } = await setup();
			expect((await ask('run-0001', 'req-A')).kind).toBe('charged');
			await ledger.finish(ALICE, 'run-0001');
			advance(60_000);
			// The same request again (a retry, the other language, a reload): free.
			expect(await ask('run-0002', 'req-A')).toEqual({
				kind: 'repeat',
				countedAt: 1_800_000_000_000
			});
			// Another account asking the same request pays its own point.
			expect((await ask('run-0003', 'req-A', BOB)).kind).toBe('charged');
			// Another request is a new charge.
			expect((await ask('run-0004', 'req-B')).kind).toBe('charged');
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(8);
			expect((await ledger.balances(BOB, null, 0, true)).pack).toBe(9);
		});

		it('charges again after 24 hours, and never counts a run that was refunded', async () => {
			const { ledger, ask, advance } = await setup();
			await ask('run-0001', 'req-A');
			await ledger.finish(ALICE, 'run-0001', { refund: true });
			// Refunded: never charged, so the next ask is charged.
			expect((await ask('run-0002', 'req-A')).kind).toBe('charged');
			await ledger.finish(ALICE, 'run-0002');
			advance(DAY - 1);
			expect((await ask('run-0003', 'req-A')).kind).toBe('repeat');
			advance(2);
			expect((await ask('run-0004', 'req-A')).kind).toBe('charged');
		});

		it('counts a request known only after the run, once it is kept with its key', async () => {
			const { ledger, advance } = await setup();
			await ledger.reserve(charge('run-0001', { cycle: null, quota: 0 }));
			await ledger.finish(ALICE, 'run-0001', { requestKey: 'req-A' });
			advance(1000);
			expect(await ledger.counted(ALICE, 'req-A', 0)).toBe(1_800_000_000_000);
			expect(await ledger.counted(BOB, 'req-A', 0)).toBeNull();
		});

		it('is free even when the account has no points left', async () => {
			const { ledger, ask } = await setup();
			for (let i = 0; i < 10; i++) {
				const id = `drain-${String(i).padStart(4, '0')}`;
				if (i === 0) await ask(id, 'req-A').then(() => ledger.finish(ALICE, id));
				else await ask(id, `other-${i}`).then(() => ledger.finish(ALICE, id));
			}
			expect((await ledger.balances(ALICE, null, 0, true)).left).toBe(0);
			expect((await ask('run-9999', 'req-A')).kind).toBe('repeat');
		});
	});

	it('refuses a database that belongs to another environment or product', async () => {
		const db = memoryDb();
		await new Ledger(db, 'https://sub3.dev/sandbox elume/app').ready();
		await expect(new Ledger(db, 'https://sub3.dev elume/app').ready()).rejects.toMatchObject({
			status: 503,
			code: 'not_configured'
		});
	});

	it('keeps the order cursor monotonic', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.setOrdersSeen(ALICE, 3);
		await ledger.setOrdersSeen(ALICE, 2);
		expect(await ledger.ordersSeen(ALICE)).toBe(3);
	});

	it('refunds a reservation whose settlement was lost, once it is stale', async () => {
		let now = 1_800_000_000_000;
		const ledger = new Ledger(memoryDb(), 'test elume/app', () => now);
		await ledger.creditReceipt(receipt(order(1), '10'));
		await ledger.reserve(charge('lost-0001', { cycle: null, quota: 0 }));
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(9);
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(0); // still young
		now += 5 * 60_000 + 1;
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(1);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(10);
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(0);
		expect(await ledger.reserve(charge('lost-0001', { cycle: null, quota: 0 }))).toMatchObject({
			kind: 'seen',
			state: 'refunded'
		});
	});

	it('holds a lock for one holder until released or expired', async () => {
		let now = 1_800_000_000_000;
		const ledger = new Ledger(memoryDb(), 'test elume/app', () => now);
		expect(await ledger.acquire(ALICE, 'explain', 'a', 1000)).toBe(true);
		expect(await ledger.acquire(ALICE, 'explain', 'b', 1000)).toBe(false);
		await ledger.release(ALICE, 'explain', 'b'); // not b's: no effect
		expect(await ledger.acquire(ALICE, 'explain', 'b', 1000)).toBe(false);
		await ledger.release(ALICE, 'explain', 'a');
		expect(await ledger.acquire(ALICE, 'explain', 'b', 1000)).toBe(true);
		now += 1001;
		expect(await ledger.acquire(ALICE, 'explain', 'c', 1000)).toBe(true);
	});

	it('reports where a kept point came from and what is left', () => {
		const after = { left: 41, plan: { left: 40, used: 260, quota: 300 }, pack: 1, frozen: 0 };
		expect(chargedOf({ plan: 1, pack: 0 }, after)).toEqual({
			kind: 'plan',
			points: 1,
			left: 41,
			frozen: 0
		});
		expect(chargedOf({ plan: 0, pack: 1 }, after).kind).toBe('pack');
	});
});
