import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { Ledger } from '../ledger.mjs';

const proof = {
	contract: 'contract',
	payer: 'payer',
	orderId: 'order',
	credits: '5',
	confirmed: true
};
const member = (id, block = 1, generation = '1') => ({
	active: true,
	cycleId: id,
	cycleEnd: 10_000,
	confirmed: true,
	blockNumber: block,
	generation
});
const worker = (data) =>
	new Promise((resolve, reject) => {
		const thread = new Worker(new URL('./ledger-worker.mjs', import.meta.url), {
			workerData: data
		});
		thread.once('message', resolve);
		thread.once('error', reject);
	});

test('exact amounts, once-only fulfillment, and unknown orders cannot be claimed by another user', () => {
	const db = new Ledger(':memory:');
	try {
		db.queue('attacker', 'contract', 'payer', 'order');
		assert.equal(db.fulfill('alice', proof), true);
		assert.equal(db.fulfill('alice', proof), false);
		assert.equal(db.balances('alice').purchased, '5');
		assert.equal(db.balances('attacker').purchased, '0');
		const huge = (2n ** 96n - 1n) * 120n;
		db.fulfill('alice', { ...proof, orderId: 'huge', credits: huge.toString() });
		assert.equal(db.balances('alice').purchased, (huge + 5n).toString());
	} finally {
		db.close();
	}
});

test('a failed balance write rolls back the fulfillment marker and can be retried', () => {
	const db = new Ledger(':memory:');
	try {
		db.account('alice');
		db.db.exec(
			"CREATE TRIGGER interrupt BEFORE UPDATE OF purchased ON accounts BEGIN SELECT RAISE(ABORT,'interrupted'); END"
		);
		assert.throws(() => db.fulfill('alice', proof), /interrupted/);
		assert.equal(db.db.prepare('SELECT COUNT(*) n FROM orders').get().n, 0);
		db.db.exec('DROP TRIGGER interrupt');
		assert.equal(db.fulfill('alice', proof), true);
		assert.equal(db.balances('alice').purchased, '5');
	} finally {
		db.close();
	}
});

test('renewal cannot reset allowance; upgrade replaces it; a stale snapshot cannot restore it', () => {
	const db = new Ledger(':memory:');
	try {
		db.fulfill('alice', proof);
		db.syncMembership('alice', member('first'), '2');
		db.reserve('alice', 'operation-1', { text: 'x' }, '1', 1);
		db.syncMembership('alice', member('first', 2), '999');
		assert.equal(db.balances('alice', 1).allowance, '1');
		db.syncMembership('alice', member('upgraded', 3, '2'), '100');
		assert.equal(db.balances('alice', 1).allowance, '100');
		assert.throws(
			() => db.reserve('alice', 'delayed-request', { premium: true }, '1', 1, member('first')),
			/changed during/
		);
		assert.equal(db.balances('alice', 1).allowance, '100');
		assert.equal(db.balances('alice').purchased, '5');
		assert.throws(() => db.syncMembership('alice', member('first', 2), '2'), /catching up/);
		assert.equal(db.balances('alice', 1).allowance, '100');
	} finally {
		db.close();
	}
});

test('failed work refunds its original reservation without adding old allowance to a new cycle', () => {
	const db = new Ledger(':memory:');
	try {
		db.fulfill('alice', proof);
		db.syncMembership('alice', member('first'), '2');
		db.reserve('alice', 'operation-1', { text: 'x' }, '4', 1);
		assert.deepEqual(db.balances('alice', 1), {
			allowance: '0',
			purchased: '3',
			total: '3',
			cycleId: 'first'
		});
		db.syncMembership('alice', member('second', 2, '2'), '100');
		db.finish('alice', 'operation-1', { failed: true }, true);
		db.finish('alice', 'operation-1', { failed: true }, true);
		assert.equal(db.balances('alice', 1).allowance, '100');
		assert.equal(db.balances('alice', 1).purchased, '5');
		assert.equal(db.reserve('alice', 'operation-1', { text: 'x' }, '4', 1).fresh, false);
		assert.throws(
			() => db.reserve('alice', 'operation-1', { text: 'different' }, '4', 1),
			/different request/
		);
	} finally {
		db.close();
	}
});

test('pending confirmations, cursor persistence and scope isolation survive a restart', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'sub3-ledger-'));
	const path = join(dir, 'ledger.sqlite');
	try {
		let db = new Ledger(path, 'sandbox:product');
		db.fulfill('alice', { ...proof, confirmed: false });
		db.advance('alice', 'contract', '50');
		db.advance('alice', 'contract', '20');
		db.close();
		assert.throws(() => new Ledger(path, 'production:product'), /different environment/);
		db = new Ledger(path, 'sandbox:product');
		assert.equal(db.balances('alice').purchased, '0');
		assert.equal(db.pending('alice', 'contract').length, 1);
		assert.equal(db.cursor('alice', 'contract'), '50');
		db.fulfill('alice', proof);
		assert.equal(db.pending('alice', 'contract').length, 0);
		assert.equal(db.balances('alice').purchased, '5');
		db.close();
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test('separate SQLite connections serialize duplicate fulfillments and cannot overspend', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'sub3-concurrency-'));
	const path = join(dir, 'ledger.sqlite');
	try {
		new Ledger(path).close();
		const grants = await Promise.all(
			Array.from({ length: 8 }, (_, index) => worker({ path, kind: 'fulfill', proof, index }))
		);
		assert.equal(grants.filter((x) => x === true).length, 1);
		assert(grants.every((x) => typeof x === 'boolean'));
		const spends = await Promise.all(
			Array.from({ length: 8 }, (_, index) => worker({ path, kind: 'spend', index }))
		);
		assert.equal(spends.filter((x) => x === true).length, 5);
		assert.equal(spends.filter((x) => x === 'insufficient').length, 3);
		const db = new Ledger(path);
		assert.equal(db.balances('alice').purchased, '0');
		db.close();
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});
