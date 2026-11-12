import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { app } from '../server.mjs';
import { configuration, planId } from '../config.mjs';

async function listen(server) {
	await new Promise((done) => server.listen(0, '127.0.0.1', done));
	return `http://127.0.0.1:${server.address().port}`;
}
async function fixture(mode = 'hybrid') {
	const dir = await mkdtemp(join(tmpdir(), 'sub3-http-'));
	const { privateKey, publicKey } = await generateKeyPair('EdDSA', { extractable: true });
	const jwk = { ...(await exportJWK(publicKey)), kid: 'test', alg: 'EdDSA' };
	const alice = `0x${'aa'.repeat(20)}`,
		bob = `0x${'bb'.repeat(20)}`;
	const contract = `0x${'cc'.repeat(20)}`,
		product = `0x${'dd'.repeat(32)}`;
	const state = {
		confirmations: 1,
		fail: false,
		block: 10,
		cycle: `0x${'01'.repeat(32)}`,
		generation: '1',
		tier: 1,
		plan: planId('basic'),
		revision: '1',
		environment: 'local'
	};
	const apiServer = createServer((req, res) => {
		const url = new URL(req.url, 'http://local');
		const user = url.searchParams.get('user') ?? alice;
		res.setHeader('Content-Type', 'application/json');
		if (state.fail) {
			res.writeHead(503).end('{}');
			return;
		}
		const now = Math.floor(Date.now() / 1000);
		const proof = {
			chainId: 'eip155:31337',
			contract,
			payer: alice,
			orderId: `0x${'11'.repeat(32)}`,
			productId: product,
			user: alice,
			planId: planId('credits-200'),
			credits: '5',
			creditsPerPack: '5',
			quantity: 1,
			confirmed: state.confirmations >= 3,
			confirmations: state.confirmations,
			requiredConfirmations: 3
		};
		let result;
		if (url.pathname === '/.well-known/jwks.json') result = { keys: [jwk] };
		else if (url.pathname === '/v1/chains')
			result = {
				environment: state.environment,
				chains: [
					{
						chainId: 'eip155:31337',
						contract,
						live: true,
						creditPacks: true,
						memberships: true,
						purchaseConfirmations: 3
					}
				]
			};
		else if (url.pathname.startsWith('/v1/products/'))
			result = {
				chains: {
					'eip155:31337': {
						membership: true,
						plans: ['basic', 'pro', 'credits-200', 'lifetime'].map((key) => ({
							planId: planId(key),
							name: key,
							price: '1.00',
							active: true,
							type: key === 'credits-200' ? 'credits' : 'subscription',
							tier: key === 'pro' ? 2 : 1,
							period: key === 'lifetime' ? 0 : 3600
						}))
					}
				}
			};
		else if (url.pathname === '/v1/membership')
			result = {
				productId: product,
				user,
				chainId: 'eip155:31337',
				contract,
				active: true,
				confirmed: true,
				planId: state.plan,
				tier: state.tier,
				generation: state.generation,
				revision: state.revision,
				blockNumber: state.block,
				cycleId: state.cycle,
				cycleStart: now - 100,
				cycleEnd: now + 3600,
				paidThrough: now + 7200
			};
		else if (url.pathname === '/v1/status')
			result = { active: true, partial: false, lifetime: true };
		else if (url.pathname === '/v1/purchases' && url.searchParams.has('order')) result = proof;
		else if (url.pathname === '/v1/purchases') {
			const offset = url.searchParams.get('offset') ?? '0';
			const visible = user === alice && offset === '0';
			result = {
				contract,
				user,
				total: user === alice ? '1' : '0',
				nextOffset: user === alice ? '1' : '0',
				purchases: visible ? [proof] : []
			};
		} else {
			res.writeHead(404).end('{}');
			return;
		}
		res.end(JSON.stringify(result));
	});
	const api = await listen(apiServer);
	const config = configuration({
		DEMO_MODE: mode,
		SUB3_ENVIRONMENT: 'local',
		SUB3_PRODUCT: product,
		SUB3_CHAIN_ID: '31337',
		SUB3_API: api,
		SUB3_SITE: api,
		APP_ORIGIN: 'http://localhost:3000',
		DATABASE: join(dir, 'demo.sqlite')
	});
	config.planAllowances[planId('basic')] = '2';
	config.planAllowances[planId('pro')] = '4';
	const demo = app(config);
	const origin = await listen(demo.server);
	// Issue tokens for the application's configured audience, never an audience supplied with a request.
	async function token(user = alice, options = {}) {
		return new SignJWT({ sub: user })
			.setProtectedHeader({ alg: 'EdDSA', kid: 'test' })
			.setIssuedAt()
			.setIssuer(options.issuer ?? api)
			.setAudience(options.audience ?? config.origin)
			.setExpirationTime(options.expired ? Math.floor(Date.now() / 1000) - 1 : '1h')
			.sign(privateKey);
	}
	async function request(path, body, id = 'operation-123', auth) {
		const bearer = auth === null ? null : (auth ?? (await token()));
		const response = await fetch(origin + path, {
			method: body ? 'POST' : 'GET',
			headers: {
				...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
				'content-type': 'application/json',
				'idempotency-key': id
			},
			...(body ? { body: JSON.stringify(body) } : {})
		});
		return { status: response.status, body: await response.json() };
	}
	return {
		state,
		alice,
		bob,
		contract,
		token,
		request,
		ledger: demo.ledger,
		async close() {
			await new Promise((done) => demo.server.close(done));
			await new Promise((done) => apiServer.close(done));
			await rm(dir, { recursive: true, force: true });
		}
	};
}

test('HTTP sessions enforce issuer/audience/expiry; invalid tokens are 401 and source failure is 503', async () => {
	const f = await fixture();
	try {
		assert.equal((await f.request('/api/account', null, undefined, null)).status, 401);
		assert.equal(
			(
				await f.request(
					'/api/account',
					null,
					undefined,
					await f.token(f.alice, { audience: 'https://other.example' })
				)
			).status,
			401
		);
		assert.equal(
			(
				await f.request(
					'/api/account',
					null,
					undefined,
					await f.token(f.alice, { issuer: 'https://sandbox.example' })
				)
			).status,
			401
		);
		assert.equal(
			(await f.request('/api/account', null, undefined, await f.token(f.alice, { expired: true })))
				.status,
			401
		);
		assert.equal((await f.request('/api/account')).status, 200);
		f.state.fail = true;
		assert.equal((await f.request('/api/account')).status, 503);
	} finally {
		await f.close();
	}
});

test('HTTP credits stay pending until confirmed, ignore client amounts, and cannot be stolen or blocked by another account', async () => {
	const f = await fixture('credits');
	try {
		const hint = {
			contract: f.contract,
			payer: f.alice,
			orderId: `0x${'11'.repeat(32)}`,
			credits: '999999'
		};
		assert.equal(
			(await f.request('/api/sync', { order: hint }, undefined, await f.token(f.bob))).status,
			403
		);
		let state = await f.request('/api/account');
		assert.equal(state.body.balances.purchased, '0');
		assert.equal(state.body.pending, 1);
		f.state.confirmations = 3;
		const duplicates = await Promise.all(
			Array.from({ length: 8 }, () => f.request('/api/sync', { order: hint }))
		);
		assert(duplicates.every((r) => r.status === 200));
		assert.equal((await f.request('/api/account')).body.balances.purchased, '5');
		assert.equal(f.ledger.balances(f.bob).purchased, '0');
	} finally {
		await f.close();
	}
});

test('HTTP hybrid actions exhaust allowance first, upgrade once, reject stale state, and refund known failures', async () => {
	const f = await fixture();
	try {
		assert.equal((await f.request('/api/run', { text: 'premium', premium: true })).status, 403);
		assert.equal((await f.request('/api/run', { text: 'x' }, 'operation-first')).status, 200);
		assert.equal((await f.request('/api/run', { text: 'x' }, 'operation-first')).status, 200);
		assert.equal((await f.request('/api/account')).body.balances.allowance, '1');
		assert.equal(
			(await f.request('/api/run', { text: 'x', fail: true }, 'operation-failure')).status,
			422
		);
		assert.equal((await f.request('/api/account')).body.balances.allowance, '1');
		f.state.plan = planId('pro');
		f.state.tier = 2;
		f.state.generation = '2';
		f.state.block = 11;
		f.state.cycle = `0x${'02'.repeat(32)}`;
		assert.equal((await f.request('/api/account')).body.balances.allowance, '4');
		assert.equal(
			(await f.request('/api/run', { text: 'pro', premium: true }, 'operation-pro')).status,
			200
		);
		assert.equal((await f.request('/api/account')).body.balances.allowance, '3');
		f.state.block = 10;
		assert.equal((await f.request('/api/account')).status, 503);
	} finally {
		await f.close();
	}
});

test('login, subscription and lifetime profiles work without opening a credit database', async () => {
	for (const mode of ['login', 'subscription', 'lifetime']) {
		const f = await fixture(mode);
		try {
			assert.equal(f.ledger, null);
			assert.equal((await f.request('/api/account')).status, 200);
			assert.equal((await f.request('/api/run', { text: 'hello' })).status, 200);
		} finally {
			await f.close();
		}
	}
});
