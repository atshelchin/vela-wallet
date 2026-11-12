import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, reconcile } from '../aggregate.mjs';

const M = '0xaa', P = '0xbb', PRO = '0x01', PACK = '0x02';
const alice = '0xA11CE', bob = '0xb0b';
const paid = (kind, itemId, beneficiary, amount, fee, timestamp = 1_800_000_000) => ({
	eventName: 'Paid',
	timestamp,
	args: { merchantId: M, productId: kind === 0 ? '0x00' : P, beneficiary, kind, itemId, amount, fee }
});

const events = [
	{ eventName: 'MerchantRegistered', args: { merchantId: M, owner: alice, handle: 'acme' } },
	paid(0, '0x00', alice, 20_000_000n, 20_000_000n),
	{ eventName: 'ProductCreated', args: { productId: P, merchantId: M, key: 'app' } },
	paid(1, PRO, alice, 5_000_000n, 100_000n),
	paid(1, PRO, alice.toLowerCase(), 5_000_000n, 100_000n),
	paid(3, PACK, bob, 10_000_000n, 150_000n, 1_800_086_400)
];

test('totals match what the contract counts, registration kept apart', () => {
	const r = aggregate(events);
	assert.equal(r.merchants, 1);
	assert.equal(r.products, 1);
	assert.equal(r.registrationFees, 20_000_000n);
	assert.deepEqual(r.totals, { revenue: 20_000_000n, fees: 350_000n, payments: 3, customers: 2 });
	assert.equal(r.byMerchant.acme.products, 1);
	assert.equal(r.byProduct['acme/app'].items[PRO].payments, 2);
	assert.equal(r.byProduct['acme/app'].items[PRO].customers, 1);
});

test('per-day series', () => {
	const r = aggregate(events);
	assert.deepEqual(Object.keys(r.byDay), ['2027-01-15', '2027-01-16']);
	assert.equal(r.byDay['2027-01-15'].registrations, 1);
	assert.equal(r.byDay['2027-01-15'].payments, 2);
	assert.equal(r.byDay['2027-01-16'].revenue, 10_000_000n);
});

test('ownership follows transfers', () => {
	const r = aggregate([...events, { eventName: 'MerchantTransferred', args: { merchantId: M, newOwner: bob } }]);
	assert.equal(r.byMerchant.acme.owner, bob);
});

test('reconcile reports every disagreement', () => {
	const r = aggregate(events);
	const chain = { merchants: 1n, products: 1n, totals: { revenue: 20_000_000n, fees: 350_000n, payments: 3, customers: 2 } };
	assert.deepEqual(reconcile(r, chain), []);
	assert.deepEqual(reconcile(r, { ...chain, totals: { ...chain.totals, payments: 4 } }), ['payments: events 3, chain 4']);
});
