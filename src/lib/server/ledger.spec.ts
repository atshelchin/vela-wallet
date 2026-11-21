// The D1 ledger over a real SQLite with the real migration: receipts credited
// once, spending atomic (allowance first, then credits), refunds exactly once.
import { describe, expect, it } from 'vitest';
import { Ledger, chargedOf } from './ledger.ts';
import { Problem } from './problem.ts';
import { memoryDb } from './test-helpers.ts';

const ALICE = `0x${'aa'.repeat(20)}`;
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
const charge = (id: string, meters: ('inspect' | 'explain')[], cycle: string | null = null) => ({
	user: ALICE,
	id,
	fingerprint: `fp-${id}`,
	meters,
	cycle,
	quota: cycle ? { inspect: 2, explain: 1 } : {}
});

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
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(200);
	});

	it('refuses a receipt sub3 should never send', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		for (const credits of ['0', '-1', '1.5', '9007199254740993', 'x']) {
			await expect(ledger.creditReceipt(receipt(order(9), credits))).rejects.toBeInstanceOf(
				Problem
			);
		}
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(0);
	});

	it('spends allowance first, then credits, and 402s when short', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '3'));
		const a = await ledger.reserve(charge('run-0001', ['inspect', 'explain'], CYCLE));
		expect(a).toMatchObject({
			fresh: true,
			charge: { allowance: { inspect: 1, explain: 1 }, credits: { inspect: 0, explain: 0 } }
		});
		const b = await ledger.reserve(charge('run-0002', ['inspect', 'explain'], CYCLE));
		// inspect allowance left (quota 2), explain allowance gone → 2 credits.
		expect(b).toMatchObject({
			fresh: true,
			charge: { allowance: { inspect: 1, explain: 0 }, credits: { inspect: 0, explain: 2 } }
		});
		expect(await ledger.balances(ALICE, CYCLE, { inspect: 2, explain: 1 })).toEqual({
			credits: 1,
			allowance: { inspect: 0, explain: 0 },
			used: { inspect: 2, explain: 1 }
		});
		await expect(
			ledger.reserve(charge('run-0003', ['inspect', 'explain'], CYCLE))
		).rejects.toMatchObject({
			status: 402,
			code: 'payment_required',
			details: { needed: 3, credits: 1 }
		});
		// Nothing was taken by the refused reservation.
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(1);
	});

	it('never lets two concurrent runs spend the same last credit', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '1'));
		const results = await Promise.allSettled(
			['run-a-0001', 'run-b-0001', 'run-c-0001'].map((id) =>
				ledger.reserve(charge(id, ['inspect']))
			)
		);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
		expect(
			results
				.filter((r) => r.status === 'rejected')
				.map((r) => (r as PromiseRejectedResult).reason.status)
		).toEqual([402, 402]);
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(0);
	});

	it('refunds a failed run exactly once, to where it came from', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '10'));
		await ledger.reserve(charge('run-0001', ['inspect', 'explain'], CYCLE)); // allowance both
		await ledger.reserve(charge('run-0002', ['inspect', 'explain'], CYCLE)); // inspect allowance, explain 2 credits
		expect(await ledger.finish(ALICE, 'run-0002', ['inspect', 'explain'])).toBe(true);
		expect(await ledger.finish(ALICE, 'run-0002', ['inspect', 'explain'])).toBe(false);
		expect(await ledger.balances(ALICE, CYCLE, { inspect: 2, explain: 1 })).toEqual({
			credits: 10,
			allowance: { inspect: 1, explain: 0 },
			used: { inspect: 1, explain: 1 }
		});
	});

	it('gives back only the explanation when only it failed', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '10'));
		await ledger.reserve(charge('run-0001', ['inspect', 'explain']));
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(7);
		await ledger.finish(ALICE, 'run-0001', ['explain']);
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(9);
		// Settled: a later full refund changes nothing.
		await ledger.finish(ALICE, 'run-0001', ['inspect', 'explain']);
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(9);
	});

	it('charges once per idempotency key and refuses a key reused for another request', async () => {
		const ledger = new Ledger(memoryDb(), 'test elume/app');
		await ledger.creditReceipt(receipt(order(1), '10'));
		expect((await ledger.reserve(charge('key-00001', ['inspect']))).fresh).toBe(true);
		expect(await ledger.reserve(charge('key-00001', ['inspect']))).toMatchObject({
			fresh: false,
			state: 'reserved'
		});
		await expect(
			ledger.reserve({ ...charge('key-00001', ['inspect']), fingerprint: 'other' })
		).rejects.toMatchObject({ status: 409 });
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(9);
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
		await ledger.reserve(charge('lost-0001', ['inspect', 'explain']));
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(7);
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(0); // still young
		now += 5 * 60_000 + 1;
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(1);
		expect((await ledger.balances(ALICE, null, {})).credits).toBe(10);
		expect(await ledger.sweepStale(ALICE, now - 5 * 60_000)).toBe(0);
		expect(await ledger.reserve(charge('lost-0001', ['inspect']))).toMatchObject({
			fresh: false,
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

	it('reports a charge paid from both allowance and credits as mixed', () => {
		const after = { credits: 3, allowance: { inspect: 9, explain: 0 }, used: null };
		const mixed = chargedOf(
			{ allowance: { inspect: 1, explain: 0 }, credits: { inspect: 0, explain: 2 } },
			after
		);
		expect(mixed).toMatchObject({ kind: 'mixed', amount: 3, allowance: 1, credits: 2 });
		expect(
			chargedOf(
				{ allowance: { inspect: 0, explain: 0 }, credits: { inspect: 1, explain: 0 } },
				after
			).kind
		).toBe('credits');
	});
});
