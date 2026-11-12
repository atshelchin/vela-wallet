// The example app against a fake sub3 API: sessions, the access cache, allowance cycles and upgrades,
// lifetime items, and credit packs recovered from /v1/orders exactly once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { app } from '../server.mjs';
import { configuration } from '../config.mjs';

const alice = `0x${'aa'.repeat(20)}`;
const bob = `0x${'bb'.repeat(20)}`;
const contract = `0x${'cc'.repeat(20)}`;
const now = () => Math.floor(Date.now() / 1000);
const id = (n) => `0x${n.toString(16).padStart(64, '0')}`;

const membership = (tier, level, generation, cycle) => ({
	active: true,
	tier,
	tierId: id(level),
	level,
	start: now() - 100,
	end: now() + 30 * 86400,
	generation: String(generation),
	revision: String(generation),
	cycle: { id: id(cycle), index: '0', start: now() - 100, end: now() + 86400 }
});
const order = (n, fields) => ({
	payer: alice,
	orderId: id(n),
	product: 'acme/app',
	productId: id(0xabc),
	item: 'credits',
	itemId: id(0xdef),
	kind: 'pack',
	action: 'purchase',
	user: alice,
	units: 1,
	credits: '1000',
	amount: '5.00',
	amountUnits: '5000000',
	confirmed: true,
	chainId: 31337,
	contract,
	...fields
});

async function listen(server) {
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	return `http://127.0.0.1:${server.address().port}`;
}

async function fixture() {
	const { privateKey, publicKey } = await generateKeyPair('EdDSA', { extractable: true });
	const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'EdDSA' };
	const state = {
		fail: false,
		hits: { access: 0, orders: 0 },
		access: { [alice]: { membership: membership('basic', 1, 1, 1), lifetime: [] } },
		orders: []
	};
	const fake = createServer((req, res) => {
		const url = new URL(req.url, 'http://x');
		const q = Object.fromEntries(url.searchParams);
		const send = (status, body) =>
			res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
		if (state.fail) return send(502, { error: 'Could not read the chain', code: 'unavailable' });
		if (url.pathname === '/.well-known/jwks.json') return send(200, { keys: [jwk] });
		if (url.pathname === '/v1/network')
			return send(200, { environment: 'local', chainId: 31337, contract, confirmations: 1 });
		if (url.pathname === '/v1/products/acme/app')
			return send(200, {
				product: 'acme/app',
				items: [
					{ key: 'basic', kind: 'tier', level: 1, price: '5.00', active: true },
					{ key: 'pro', kind: 'tier', level: 2, price: '20.00', active: true },
					{ key: 'old', kind: 'tier', level: 1, price: '1.00', active: false },
					{ key: 'forever', kind: 'lifetime', level: 0, price: '99.00', active: true },
					{ key: 'credits', kind: 'pack', level: 0, price: '5.00', credits: '1000', active: true }
				]
			});
		if (url.pathname === '/v1/access') {
			state.hits.access++;
			const a = state.access[q.user] ?? { membership: null, lifetime: [] };
			return send(200, {
				product: q.product,
				user: q.user,
				...a,
				chainId: 31337,
				contract,
				confirmed: true
			});
		}
		if (url.pathname === '/v1/orders') {
			state.hits.orders++;
			const all = state.orders.filter((o) => o.user === q.user && o.product === q.product);
			const offset = Number(q.offset);
			const orders = all.slice(offset, offset + Number(q.limit));
			return send(200, {
				total: String(all.length),
				offset,
				limit: Number(q.limit),
				nextOffset: String(offset + orders.length),
				orders
			});
		}
		const [, , , payer, orderId] = url.pathname.split('/');
		const found = state.orders.find((o) => o.payer === payer && o.orderId === orderId);
		if (found) return send(200, found);
		send(404, { error: 'No such order', code: 'unknown_order' });
	});
	const api = await listen(fake);
	const config = configuration({
		SUB3_ENVIRONMENT: 'local',
		SUB3_PRODUCT: 'acme/app',
		SUB3_API: api,
		SUB3_SITE: 'http://localhost:5317',
		APP_ORIGIN: 'http://localhost:3317',
		DATABASE: ':memory:'
	});
	const demo = app(config);
	const origin = await listen(demo.server);
	const token = (
		sub = alice,
		{ issuer = config.site, audience = config.origin, expires = '1h' } = {}
	) =>
		new SignJWT({})
			.setProtectedHeader({ alg: 'EdDSA', kid: 'k1' })
			.setSubject(sub)
			.setIssuer(issuer)
			.setAudience(audience)
			.setIssuedAt()
			.setExpirationTime(expires)
			.sign(privateKey);
	async function call(path, body, { as = alice, auth, key = crypto.randomUUID() } = {}) {
		const bearer = auth === undefined ? await token(as) : auth;
		const response = await fetch(origin + path, {
			method: body ? 'POST' : 'GET',
			headers: {
				...(bearer && { authorization: `Bearer ${bearer}` }),
				'content-type': 'application/json',
				'idempotency-key': key
			},
			body: body && JSON.stringify(body)
		});
		return { status: response.status, body: await response.json() };
	}
	return {
		state,
		token,
		call,
		async close() {
			await new Promise((done) => demo.server.close(done));
			await new Promise((done) => fake.close(done));
		}
	};
}

test('sessions: EdDSA only, exact issuer and audience; a sub3 outage is 503, never a sign-out', async (t) => {
	const f = await fixture();
	t.after(f.close);
	assert.equal((await f.call('/api/account', null, { auth: null })).status, 401);
	assert.equal(
		(
			await f.call('/api/account', null, {
				auth: await f.token(alice, { audience: 'https://evil.example' })
			})
		).status,
		401
	);
	assert.equal(
		(
			await f.call('/api/account', null, {
				auth: await f.token(alice, { issuer: 'https://evil.example' })
			})
		).status,
		401
	);
	assert.equal(
		(await f.call('/api/account', null, { auth: await f.token(alice, { expires: '-1s' }) })).status,
		401
	);
	const hs256 = await new SignJWT({})
		.setProtectedHeader({ alg: 'HS256' })
		.setSubject(alice)
		.setIssuer('http://localhost:5317')
		.setAudience('http://localhost:3317')
		.setExpirationTime('1h')
		.sign(new TextEncoder().encode('a shared secret anyone could guess'));
	assert.equal((await f.call('/api/account', null, { auth: hs256 })).status, 401);
	assert.equal((await f.call('/api/account')).status, 200);
	f.state.fail = true; // 502 unavailable: unknown, not "unpaid"
	assert.equal((await f.call('/api/refresh', {})).status, 503);
	assert.equal(
		(await f.call('/api/run', { text: 'x' })).status,
		200,
		'the cached access still answers'
	);
	const unknown = await f.call('/api/run', { text: 'x' }, { as: bob });
	assert.equal(unknown.status, 503, 'no cached answer: unknown, not 402 or 403');
});

test('access is cached per user and re-read after checkout', async (t) => {
	const f = await fixture();
	t.after(f.close);
	await f.call('/api/account');
	await f.call('/api/account');
	assert.equal(f.state.hits.access, 1);
	await f.call('/api/refresh', {});
	assert.equal(f.state.hits.access, 2);
	const config = await f.call('/api/config', null, { auth: null });
	assert.deepEqual(
		config.body.items.map((i) => i.key),
		['basic', 'pro', 'forever', 'credits']
	);
});

test('allowance resets per cycle id; an upgrade starts a new cycle and unlocks Pro at once', async (t) => {
	const f = await fixture();
	t.after(f.close);
	assert.equal((await f.call('/api/account')).body.allowance, '10');
	assert.equal((await f.call('/api/run', { text: 'hi' })).body.text, 'HI');
	assert.equal((await f.call('/api/run', { text: 'x', fail: true })).status, 422);
	assert.equal((await f.call('/api/account')).body.allowance, '9');
	assert.equal((await f.call('/api/run', { text: 'x', premium: true })).status, 403);

	// The user upgrades to Pro in the checkout popup; the app is told { payer, orderId }.
	f.state.access[alice].membership = membership('pro', 2, 2, 2);
	const upgrade = order(7, { kind: 'tier', item: 'pro', action: 'upgrade', credits: '0' });
	f.state.orders.push(upgrade);
	const after = await f.call('/api/refresh', { order: { payer: alice, orderId: upgrade.orderId } });
	assert.equal(after.body.pending, false);
	assert.equal(after.body.tier, 'pro');
	assert.equal(after.body.allowance, '100');
	assert.equal(after.body.credits, '0', 'a tier order adds no credits');
	assert.equal((await f.call('/api/run', { text: 'x', premium: true })).status, 200);
});

test('lifetime items unlock Pro without a tier; actions then need credits', async (t) => {
	const f = await fixture();
	t.after(f.close);
	f.state.access[alice] = { membership: null, lifetime: ['forever'] };
	const account = (await f.call('/api/refresh', {})).body;
	assert.equal(account.premium, true);
	assert.equal(account.allowance, '0');
	assert.equal((await f.call('/api/run', { text: 'x', premium: true })).status, 402);
});

test('packs: confirmed receipts are credited once, lost callbacks are recovered, unconfirmed ones wait', async (t) => {
	const f = await fixture();
	t.after(f.close);
	const paid = order(1);
	const confirming = order(2, { credits: '2000', confirmed: false });
	f.state.orders.push(paid, confirming, order(3, { user: bob, payer: bob }));
	// A checkout result that never reached the app: found by /v1/orders.
	let account = (await f.call('/api/refresh', {})).body;
	assert.equal(account.credits, '1000');
	assert.equal(account.waiting, 1);
	// The unconfirmed order's result arrives: still pending, nothing credited.
	const hint = { payer: alice, orderId: confirming.orderId };
	assert.equal((await f.call('/api/refresh', { order: hint })).body.pending, true);
	// Repeated and concurrent refreshes never credit twice.
	confirming.confirmed = true;
	const results = await Promise.all(
		Array.from({ length: 6 }, () => f.call('/api/refresh', { order: hint }))
	);
	assert(results.every((r) => r.status === 200 && r.body.pending === false));
	account = (await f.call('/api/account')).body;
	assert.equal(account.credits, '3000');
	// Someone else's order cannot be claimed, and an unknown one stays pending instead of failing.
	const theirs = { payer: bob, orderId: id(3) };
	assert.equal((await f.call('/api/refresh', { order: theirs })).status, 403);
	assert.equal(
		(await f.call('/api/refresh', { order: { payer: alice, orderId: id(99) } })).body.pending,
		true
	);
	assert.equal((await f.call('/api/account', null, { as: bob })).body.credits, '0');
	assert.equal((await f.call('/api/refresh', {}, { as: bob })).body.credits, '1000');
	// Spending uses this cycle's allowance before purchased credits.
	for (let i = 0; i < 11; i++) await f.call('/api/run', { text: 'x' });
	assert.deepEqual(
		(({ allowance, credits }) => ({ allowance, credits }))((await f.call('/api/account')).body),
		{ allowance: '0', credits: '2999' }
	);
});
