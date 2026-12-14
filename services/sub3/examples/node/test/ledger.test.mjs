import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { balances, creditOrder, finish, reserve } from '../ledger.mjs';
import { openLedger } from '../sqlite.mjs';

const order = (orderId = '0x01', credits = '1000') => ({
	chainId: 5042,
	contract: '0xCC',
	payer: '0xAA',
	orderId,
	user: '0xAA',
	credits
});
const worker = (workerData) =>
	new Promise((resolve, reject) => {
		const thread = new Worker(new URL('./ledger-worker.mjs', import.meta.url), { workerData });
		thread.once('message', resolve);
		thread.once('error', reject);
	});

test('a receipt is credited exactly once, whatever the letter case; big amounts stay exact', () => {
	const db = openLedger(':memory:', 'test');
	assert.equal(creditOrder(db, order()), true);
	assert.equal(creditOrder(db, order()), false);
	assert.equal(creditOrder(db, { ...order(), contract: '0xcc', payer: '0xaa' }), false);
	assert.equal(balances(db, '0xaa', null, 0n).credits, '1000');
	const huge = ((2n ** 96n - 1n) * 120n).toString();
	assert.equal(creditOrder(db, order('0x02', huge)), true);
	assert.equal(balances(db, '0xaa', null, 0n).credits, (BigInt(huge) + 1000n).toString());
	assert.throws(() => creditOrder(db, order('0x03', '0')), /Unexpected receipt/);
	db.close();
});

test('a failed balance write rolls the receipt back, so a retry credits it', () => {
	const db = openLedger(':memory:', 'test');
	db.exec(
		"CREATE TRIGGER stop BEFORE INSERT ON credits BEGIN SELECT RAISE(ABORT, 'disk full'); END"
	);
	assert.throws(() => creditOrder(db, order()), /disk full/);
	assert.equal(db.get('SELECT COUNT(*) AS n FROM receipts').n, 0);
	db.exec('DROP TRIGGER stop');
	assert.equal(creditOrder(db, order()), true);
	db.close();
});

test('allowance is per cycle id: a new cycle (next month or an upgrade) starts fresh', () => {
	const db = openLedger(':memory:', 'test');
	const user = '0xaa';
	assert.deepEqual(reserve(db, user, 'a1', {}, 3n, 'cycle-1', 5n), {
		fresh: true,
		charged: { allowance: '3', credits: '0' }
	});
	assert.equal(balances(db, user, 'cycle-1', 5n).allowance, '2');
	assert.equal(balances(db, user, 'cycle-2', 100n).allowance, '100');
	assert.throws(
		() => reserve(db, user, 'a2', {}, 3n, 'cycle-1', 5n),
		(e) => e.status === 402
	);
	creditOrder(db, order());
	reserve(db, user, 'a2', {}, 3n, 'cycle-1', 5n); // 2 from the allowance, 1 purchased credit
	assert.deepEqual(balances(db, user, 'cycle-1', 5n), { allowance: '0', credits: '999' });
	db.close();
});

test('an action id is charged once; a known failure gives everything back', () => {
	const db = openLedger(':memory:', 'test');
	const user = '0xaa';
	creditOrder(db, order('0x01', '10'));
	reserve(db, user, 'job', { text: 'x' }, 4n, 'c', 2n);
	assert.deepEqual(reserve(db, user, 'job', { text: 'x' }, 4n, 'c', 2n), {
		fresh: false,
		state: 'reserved',
		result: null
	});
	assert.throws(
		() => reserve(db, user, 'job', { text: 'y' }, 4n, 'c', 2n),
		(e) => e.status === 409
	);
	assert.equal(finish(db, user, 'job', { error: 'failed' }, { failed: true }), true);
	assert.equal(finish(db, user, 'job', { error: 'failed' }, { failed: true }), false);
	assert.deepEqual(balances(db, user, 'c', 2n), { allowance: '2', credits: '10' });
	reserve(db, user, 'ok', {}, 1n, 'c', 2n);
	finish(db, user, 'ok', { text: 'done' });
	assert.deepEqual(reserve(db, user, 'ok', {}, 1n, 'c', 2n).result, { text: 'done' });
	db.close();
});

test('the database refuses another environment or product', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'sub3-ledger-'));
	const path = join(dir, 'ledger.sqlite');
	openLedger(path, 'sandbox acme/app').close();
	assert.throws(() => openLedger(path, 'production acme/app'), /another environment/);
	await rm(dir, { recursive: true, force: true });
});

test('concurrent connections credit a receipt once and never overspend', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'sub3-ledger-'));
	const path = join(dir, 'ledger.sqlite');
	try {
		openLedger(path, 'test').close();
		const credited = await Promise.all(
			Array.from({ length: 8 }, () =>
				worker({ path, kind: 'credit', order: { ...order('0x09', '5'), user: 'alice' } })
			)
		);
		assert.equal(credited.filter((r) => r === true).length, 1);
		const spent = await Promise.all(
			Array.from({ length: 12 }, (_, index) => worker({ path, kind: 'spend', index }))
		);
		assert.equal(spent.filter((r) => r === true).length, 5);
		assert.equal(spent.filter((r) => r === 'insufficient').length, 7);
		const db = openLedger(path, 'test');
		assert.equal(balances(db, 'alice', null, 0n).credits, '0');
		db.close();
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
