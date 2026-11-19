// The example app against the fake sub3 API (../../testing/fake-sub3.mjs): sessions, the access cache,
// allowance cycles and upgrades, lifetime items, and credit packs recovered from /v1/orders exactly once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import { app } from '../server.mjs';
import { configuration, entitlements } from '../config.mjs';
import { startFakeSub3 } from '../../testing/fake-sub3.mjs';

const alice = `0x${'aa'.repeat(20)}`;
const bob = `0x${'bb'.repeat(20)}`;
const id = (n) => `0x${n.toString(16).padStart(64, '0')}`;

async function listen(server) {
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	return `http://127.0.0.1:${server.address().port}`;
}

async function fixture(options = {}) {
	const sub3 = await startFakeSub3({
		product: 'acme/app',
		site: 'http://localhost:5317',
		audience: 'http://localhost:3317',
		...options
	});
	const { state } = sub3;
	const membership = (tier, level, generation, cycle) =>
		sub3.membership(tier, level, { generation, cycle });
	const order = (n, fields) => sub3.order({ payer: alice, user: alice, orderId: id(n), ...fields });
	state.access[alice] = { membership: membership('basic', 1, 1, 1), lifetime: [] };
	const config = configuration({
		SUB3_ENVIRONMENT: 'local',
		SUB3_PRODUCT: 'acme/app',
		SUB3_API: sub3.api,
		SUB3_SITE: sub3.site,
		APP_ORIGIN: 'http://localhost:3317',
		DATABASE: ':memory:'
	});
	const demo = app(config);
	const origin = await listen(demo.server);
	const token = (sub = alice, { issuer, audience, expires } = {}) =>
		sub3.token(sub, { issuer, audience, expires });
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
		api: sub3.api,
		state,
		token,
		call,
		membership,
		order,
		async close() {
			await new Promise((done) => demo.server.close(done));
			await sub3.close();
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
		(await f.call('/api/account', null, { auth: await f.token(alice, { expires: -1 }) })).status,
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
	f.state.access[alice].membership = f.membership('pro', 2, 2, 2);
	const upgrade = f.order(7, { kind: 'tier', item: 'pro', action: 'upgrade', credits: '0' });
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
	const paid = f.order(1);
	const confirming = f.order(2, { credits: '2000', confirmed: false });
	f.state.orders.push(paid, confirming, f.order(3, { user: bob, payer: bob }));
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

test('out of credits: the 402 offers x402 purchase links, and a pack paid elsewhere is used on the retry', async (t) => {
	const f = await fixture({ x402: true });
	t.after(f.close);
	// Bob has no tier and no credits. Only active packs are offered, each for the signed-in user.
	const short = await f.call('/api/run', { text: 'x' }, { as: bob });
	assert.equal(short.status, 402);
	assert.deepEqual(short.body, {
		error: 'Not enough credits: buy a pack to continue',
		code: 'payment_required',
		pending: 0,
		purchase: [
			{
				item: 'credits',
				name: '1000 credits',
				price: '5.00',
				credits: '1000',
				url: `${f.api}/v1/x402/acme/app/credits?user=${bob}`
			}
		]
	});
	// An agent pays the link: sub3 records the order, and nobody tells this app. While it is confirming the
	// app says so; once confirmed, the same request is served, and the receipt is credited exactly once.
	const paid = f.order(5, { payer: `0x${'dd'.repeat(20)}`, user: bob, confirmed: false });
	f.state.orders.push(paid);
	assert.equal((await f.call('/api/run', { text: 'x' }, { as: bob })).body.pending, 1);
	paid.confirmed = true;
	const served = await f.call('/api/run', { text: 'x' }, { as: bob });
	assert.deepEqual(served.body.charged, { allowance: '0', credits: '1' });
	assert.equal((await f.call('/api/refresh', {}, { as: bob })).body.credits, '999');
});

test('where sub3 offers no x402 purchases the 402 has no links', async (t) => {
	const f = await fixture();
	t.after(f.close);
	const short = await f.call('/api/run', { text: 'x' }, { as: bob });
	assert.equal(short.status, 402);
	assert.deepEqual(short.body.purchase, []);
});

test('the rules name no item keys: they work for any product as created in the dashboard', () => {
	const t = Math.floor(Date.now() / 1000);
	const cycle = { id: id(1), index: '0', start: t - 10, end: t + 86400 };
	const tier = (key, level) => ({ active: true, tier: key, level, start: t - 10, end: t + 99, cycle });
	assert.equal(entitlements({ membership: null, lifetime: [] }).paid, false);
	const monthly = entitlements({ membership: tier('monthly', 1), lifetime: [] });
	assert.deepEqual([monthly.paid, monthly.premium, monthly.allowance], [true, false, 10n]);
	const team = entitlements({ membership: tier('team', 3), lifetime: [] });
	assert.deepEqual([team.paid, team.premium, team.allowance], [true, true, 1000n]);
	const founder = entitlements({ membership: null, lifetime: ['founder'] });
	assert.deepEqual([founder.paid, founder.premium, founder.allowance], [true, true, 0n]);
	const ended = entitlements({ membership: { ...tier('monthly', 1), end: t - 1 }, lifetime: [] });
	assert.equal(ended.paid, false);
});

test('configuration accepts every public environment, whose base URLs may have a path', () => {
	for (const [environment, base] of [
		['production', 'https://sub3.dev'],
		['sandbox', 'https://sub3.dev/sandbox']
	]) {
		const config = configuration({
			SUB3_ENVIRONMENT: environment,
			SUB3_PRODUCT: 'acme/app',
			APP_ORIGIN: 'https://app.example'
		});
		assert.equal(config.site, base);
		assert.equal(config.api, base);
	}
	for (const bad of [
		{ APP_ORIGIN: 'https://app.example/' },
		{ APP_ORIGIN: 'https://app.example/path' },
		{ SUB3_SITE: 'https://sub3.dev/sandbox/' }
	])
		assert.throws(() =>
			configuration({ SUB3_PRODUCT: 'acme/app', APP_ORIGIN: 'https://app.example', ...bad })
		);
});
