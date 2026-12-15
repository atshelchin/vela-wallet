// Client credentials (clients.ts) on plain Requests: the real SQL (node:sqlite with every
// migration), a fake sub3, and a fake RPC that answers the ERC-6492 validator's call as a chain
// would (0x01 for the one signature it is told is valid, 0x00 or a revert otherwise). The
// signature check against a real chain is proved end to end (a local fork), not here.
import { beforeEach, describe, expect, it } from 'vitest';
import { answer } from './api.ts';
import { Ledger } from './ledger.ts';
import { Sub3, type ElumeEnv } from './sub3.ts';
import { handleAccount, handleAiUsage, handleInspect, resetAnonymousLimits } from './handlers.ts';
import {
	CLIENT_IDLE_MS,
	NONCE_TTL_MS,
	handleClientExchange,
	handleClientNonce,
	handleClientRemove,
	handleClientsList,
	resetClientLimits,
	type ClientDeps
} from './clients.ts';
import { checksummed } from '#lib/airkeys/typed-data.ts';
import { clientResources, formatSiwe, siweHash } from './siwe.ts';
import { validatorCallData } from './signature-check.ts';
import { CHAIN_ID, ORIGIN, PRODUCT, SITE, fakeSub3, memoryDb } from './test-helpers.ts';

const ALICE = '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe0001';
const BOB = '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe0002';
const GOOD = `0x${'11'.repeat(65)}`;
const RPC = 'https://rpc.chain.test/';
const INSTALLATION = 'AAECAwQFBgcICQoLDA0ODw';
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = (r: Response): Promise<any> => r.json();

beforeEach(() => {
	resetAnonymousLimits();
	resetClientLimits();
});

async function setup() {
	let clock = Date.UTC(2026, 10, 30, 12);
	const now = () => clock;
	const fake = await fakeSub3(now);
	const db = memoryDb();
	const rpc = { mode: 'chain' as 'chain' | 'down' | 'revert', valid: new Set<string>(), calls: 0 };
	const fetch: typeof globalThis.fetch = async (input, init) => {
		const url = String(input instanceof Request ? input.url : input);
		if (!url.startsWith(RPC)) {
			const r = await fake.fetch(input, init);
			// sub3 names its network's RPC, as sub3.dev does.
			if (new URL(url).pathname.endsWith('/v1/network')) {
				const body = (await r.json()) as Record<string, unknown>;
				return Response.json({
					...body,
					addEthereumChain: { rpcUrls: [RPC, 'http://evil.test/'] }
				});
			}
			return r;
		}
		rpc.calls++;
		if (rpc.mode === 'down') return new Response('bad gateway', { status: 502 });
		const { params } = JSON.parse(String(init?.body));
		const data = params[0].data as string;
		if (rpc.mode === 'revert')
			return Response.json({
				jsonrpc: '2.0',
				id: 1,
				error: { code: 3, message: 'execution reverted' }
			});
		return Response.json({ jsonrpc: '2.0', id: 1, result: rpc.valid.has(data) ? '0x01' : '0x00' });
	};
	const sub3 = new Sub3(
		{ site: SITE, api: SITE, origin: ORIGIN, product: PRODUCT, environment: 'sandbox' },
		{ fetch, keys: fake.keys, now }
	);
	const ledger = new Ledger(db, `${SITE} ${PRODUCT}`, now);
	const env: ElumeEnv = { SUB3_SITE: SITE, SUB3_PRODUCT: PRODUCT, APP_ORIGIN: ORIGIN, DB: db };
	const deps: ClientDeps = { dev: false, sub3, ledger, fetch, now };
	const session = async (user: string) => ({ authorization: `Bearer ${await fake.token(user)}` });
	const post = (path: string, body?: unknown, headers: Record<string, string> = {}) =>
		new Request(`${ORIGIN}${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', ...headers },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	const call = (run: () => Promise<Response>) => answer(run);
	const nonce = async () =>
		read(await call(() => handleClientNonce(post('/api/v1/clients/nonce', {}), env, deps)));
	/** A message as a client builds it, with these values changed. */
	const message = (n: { nonce: string; issuedAt: string }, o: Record<string, unknown> = {}) =>
		formatSiwe({
			domain: new URL(ORIGIN).host,
			address: checksummed(ALICE),
			app: 'Vela Wallet',
			uri: ORIGIN,
			chainId: CHAIN_ID,
			nonce: n.nonce,
			issuedAt: n.issuedAt,
			expirationTime: null,
			notBefore: null,
			requestId: null,
			resources: clientResources(INSTALLATION, 'iPhone'),
			...o
		});
	/** The validator call that the fake chain answers 0x01 to: this message, signed with GOOD. */
	const accept = (text: string, address = ALICE, signature = GOOD) =>
		rpc.valid.add(validatorCallData(address, siweHash(text), signature));
	const exchange = (body: Record<string, unknown>) =>
		call(() =>
			handleClientExchange(
				post('/api/v1/clients', {
					signature: GOOD,
					installation: INSTALLATION,
					label: 'iPhone',
					...body
				}),
				env,
				deps
			)
		);
	const signIn = async (o: Record<string, unknown> = {}, body: Record<string, unknown> = {}) => {
		const n = await nonce();
		const text = message(n, o);
		accept(text, String(o.address ?? ALICE).toLowerCase());
		return exchange({ message: text, ...body });
	};
	const get = (path: string, headers: Record<string, string>) =>
		new Request(`${ORIGIN}${path}`, { headers });
	const del = (path: string, headers: Record<string, string>) =>
		new Request(`${ORIGIN}${path}`, { method: 'DELETE', headers });
	return {
		env,
		deps,
		db,
		rpc,
		fake,
		session,
		nonce,
		message,
		accept,
		exchange,
		signIn,
		post,
		get,
		del,
		call,
		tick: (ms: number) => (clock += ms),
		now
	};
}

describe('POST /api/v1/clients/nonce', () => {
	it('gives a nonce, its issuedAt and expiry, and what the message names', async () => {
		const t = await setup();
		const n = await t.nonce();
		expect(n).toMatchObject({
			domain: 'elume.test',
			uri: ORIGIN,
			chainId: CHAIN_ID,
			version: '1',
			issuedAt: new Date(t.now()).toISOString(),
			expiresAt: new Date(t.now() + NONCE_TTL_MS).toISOString()
		});
		expect(n.nonce).toMatch(/^[0-9a-f]{32}$/);
	});
	it('takes no field, and answers not_configured without sub3', async () => {
		const t = await setup();
		const r = await t.call(() =>
			handleClientNonce(t.post('/api/v1/clients/nonce', { x: 1 }), t.env, t.deps)
		);
		expect(r.status).toBe(400);
		const off = await t.call(() =>
			handleClientNonce(t.post('/api/v1/clients/nonce'), { ELUME_BILLING: 'off' }, { dev: true })
		);
		expect(off.status).toBe(503);
		expect((await read(off)).code).toBe('not_configured');
	});
	it('is braked per IP: 30 a minute', async () => {
		const t = await setup();
		for (let i = 0; i < 30; i++) await t.nonce();
		const r = await t.call(() => handleClientNonce(t.post('/api/v1/clients/nonce'), t.env, t.deps));
		expect(r.status).toBe(429);
		expect(r.headers.get('retry-after')).toBeTruthy();
	});
});

describe('POST /api/v1/clients: the exchange', () => {
	it('a signature the chain accepts gives a token for the address, ninety days from now', async () => {
		const t = await setup();
		const r = await t.signIn();
		expect(r.status).toBe(200);
		const body = await read(r);
		expect(body).toMatchObject({
			address: ALICE,
			expires_at: new Date(t.now() + CLIENT_IDLE_MS).toISOString()
		});
		expect(body.client_token).toMatch(/^elume_ct_[A-Za-z0-9_-]{43}$/);
		expect(body.client_id).toMatch(/^cl_[0-9a-f]{32}$/);
		// Asked of the RPC sub3 names (http elsewhere than this machine is never asked).
		expect(t.rpc.calls).toBe(1);
		// Kept only as a hash.
		const row = t.db.raw.prepare('SELECT * FROM clients').get() as Record<string, unknown>;
		expect(JSON.stringify(row)).not.toContain(body.client_token);
		expect(row).toMatchObject({ address: ALICE, label: 'iPhone', app: 'Vela Wallet' });
	});

	const refused = async (
		o: Record<string, unknown>,
		body: Record<string, unknown> = {}
	): Promise<{ status: number; body: Record<string, unknown> }> => {
		const t = await setup();
		const r = await t.signIn(o, body);
		return { status: r.status, body: await read(r) };
	};
	it('another domain, URI, chain or statement is refused by rule', async () => {
		expect(await refused({ domain: 'evil.test' })).toMatchObject({
			status: 400,
			body: { code: 'invalid_request', rule: 'domain', expected: 'elume.test' }
		});
		expect((await refused({ uri: 'https://evil.test' })).body.rule).toBe('uri');
		expect(await refused({ chainId: 1 })).toMatchObject({
			status: 400,
			body: { rule: 'chain_id', expected: CHAIN_ID }
		});
		expect((await refused({ app: '' })).body.rule).toBe('statement');
		expect((await refused({ address: ALICE })).body.rule).toBe('checksum');
	});
	it('resources other than the installation and the label are refused', async () => {
		expect((await refused({ resources: clientResources(INSTALLATION, 'Mac') })).body.rule).toBe(
			'resources'
		);
		expect((await refused({}, { label: 'Mac' })).body.rule).toBe('resources');
		expect((await refused({ resources: [] })).body.rule).toBe('resources');
	});
	it('a message expired, or not valid yet, is refused', async () => {
		const past = new Date(Date.UTC(2026, 10, 30, 11)).toISOString();
		const later = new Date(Date.UTC(2026, 10, 30, 13)).toISOString();
		expect((await refused({ expirationTime: past })).body.rule).toBe('expiration_time');
		expect((await refused({ notBefore: later })).body.rule).toBe('not_before');
	});
	it('Issued At must be the one given with the nonce', async () => {
		const t = await setup();
		const n = await t.nonce();
		const text = t.message({ nonce: n.nonce, issuedAt: '2026-11-30T11:59:00.000Z' });
		t.accept(text);
		const r = await t.exchange({ message: text });
		expect((await read(r)).rule).toBe('issued_at');
	});
	it('a nonce is spent by the first exchange that names it, whatever its outcome', async () => {
		const t = await setup();
		const n = await t.nonce();
		const wrong = t.message(n, { domain: 'evil.test' });
		expect((await t.exchange({ message: wrong })).status).toBe(400);
		const right = t.message(n);
		t.accept(right);
		const again = await t.exchange({ message: right });
		expect(again.status).toBe(401);
		expect(await read(again)).toMatchObject({ code: 'sign_in', reason: 'nonce_used' });
	});
	it('a reused nonce, an expired one and one never issued answer sign_in', async () => {
		const t = await setup();
		const n = await t.nonce();
		const text = t.message(n);
		t.accept(text);
		expect((await t.exchange({ message: text })).status).toBe(200);
		expect(await read(await t.exchange({ message: text }))).toMatchObject({ reason: 'nonce_used' });
		const late = await t.nonce();
		t.tick(NONCE_TTL_MS);
		const lateText = t.message(late);
		t.accept(lateText);
		expect(await read(await t.exchange({ message: lateText }))).toMatchObject({
			code: 'sign_in',
			reason: 'nonce_expired'
		});
		const never = t.message({ nonce: 'f'.repeat(32), issuedAt: n.issuedAt });
		expect(await read(await t.exchange({ message: never }))).toMatchObject({
			reason: 'nonce_unknown'
		});
	});
	it('a signature the chain does not accept, or reverts on, answers sign_in', async () => {
		const t = await setup();
		const n = await t.nonce();
		const r = await t.exchange({ message: t.message(n) });
		expect(r.status).toBe(401);
		expect(await read(r)).toMatchObject({
			code: 'sign_in',
			reason: 'signature',
			chainId: CHAIN_ID
		});
		t.rpc.mode = 'revert';
		const m = await t.nonce();
		expect((await t.exchange({ message: t.message(m) })).status).toBe(401);
	});
	it('the chain not answering is a 503, never an acceptance', async () => {
		const t = await setup();
		t.rpc.mode = 'down';
		const n = await t.nonce();
		const text = t.message(n);
		t.accept(text);
		const r = await t.exchange({ message: text });
		expect(r.status).toBe(503);
		expect(await read(r)).toMatchObject({
			code: 'upstream',
			tried: [{ rpc: 'rpc.chain.test', why: 'HTTP 502' }]
		});
	});
	it('the body is checked first: fields, signature, installation, label', async () => {
		const t = await setup();
		const n = await t.nonce();
		const message = t.message(n);
		for (const [body, field] of [
			[{ message, extra: 1 }, undefined],
			[{ message, signature: '0x1' }, 'signature'],
			[{ message, installation: 'short' }, 'installation'],
			[{ message, label: ' iPhone' }, 'label'],
			[{ message, label: 'a‮b' }, 'label'],
			[{ message, label: 'x'.repeat(65) }, 'label'],
			[{ message: 'hello' }, 'message']
		] as const) {
			const r = await t.exchange(body);
			expect(r.status).toBe(400);
			if (field) expect((await read(r)).field).toBe(field);
		}
	});
	it('signing in again from the same installation replaces the token; another installation is another client', async () => {
		const t = await setup();
		const first = await read(await t.signIn());
		t.tick(60_000);
		const second = await read(await t.signIn());
		expect(second.client_id).toBe(first.client_id);
		expect(second.client_token).not.toBe(first.client_token);
		const old = await t.call(() =>
			handleAccount(
				t.get('/api/v1/account', { authorization: `Bearer ${first.client_token}` }),
				t.env,
				t.deps
			)
		);
		expect(old.status).toBe(401);
		const other = await read(
			await t.signIn(
				{ resources: clientResources('BBECAwQFBgcICQoLDA0ODw', 'Mac') },
				{ installation: 'BBECAwQFBgcICQoLDA0ODw', label: 'Mac' }
			)
		);
		expect(other.client_id).not.toBe(first.client_id);
	});
});

describe('the client token in use', () => {
	it('reads /account as its address', async () => {
		const t = await setup();
		const { client_token } = await read(await t.signIn());
		const r = await t.call(() =>
			handleAccount(
				t.get('/api/v1/account', { authorization: `Bearer ${client_token}` }),
				t.env,
				t.deps
			)
		);
		expect(r.status).toBe(200);
		expect((await read(r)).address).toBe(ALICE);
	});
	it('is accepted by /inspect as its address (a request the core cannot read: 400, not 401)', async () => {
		const t = await setup();
		t.fake.state.access[ALICE] = { membership: t.fake.membership('pro', 1), lifetime: [] };
		const { client_token } = await read(await t.signIn());
		const r = await t.call(() =>
			handleInspect(
				t.post(
					'/api/v1/inspect',
					{ request: { foo: 1 } },
					{ authorization: `Bearer ${client_token}` }
				),
				t.env,
				{ ...t.deps, fetch: () => Promise.reject(new Error('offline')) }
			)
		);
		expect(r.status).toBe(400);
		const bad = await t.call(() =>
			handleInspect(
				t.post(
					'/api/v1/inspect',
					{ request: { foo: 1 } },
					{ authorization: `Bearer elume_ct_${'A'.repeat(43)}` }
				),
				t.env,
				t.deps
			)
		);
		expect(bad.status).toBe(401);
		expect(await read(bad)).toMatchObject({ code: 'sign_in', reason: 'client_unknown' });
	});
	it('may not list clients, remove another, or reach the owner’s endpoint', async () => {
		const t = await setup();
		const a = await read(await t.signIn());
		const b = await read(
			await t.signIn(
				{ resources: clientResources('BBECAwQFBgcICQoLDA0ODw', 'Mac') },
				{ installation: 'BBECAwQFBgcICQoLDA0ODw', label: 'Mac' }
			)
		);
		const bearer = { authorization: `Bearer ${a.client_token}` };
		const list = await t.call(() =>
			handleClientsList(t.get('/api/v1/clients', bearer), t.env, t.deps)
		);
		expect(list.status).toBe(403);
		expect((await read(list)).code).toBe('forbidden');
		const other = await t.call(() =>
			handleClientRemove(
				t.del(`/api/v1/clients/${b.client_id}`, bearer),
				t.env,
				t.deps,
				b.client_id
			)
		);
		expect(other.status).toBe(403);
		const admin = await t.call(() =>
			handleAiUsage(
				t.get('/api/v1/admin/ai-usage', bearer),
				{ ...t.env, ELUME_ADMINS: ALICE },
				t.deps
			)
		);
		expect(admin.status).toBe(404);
		// A token is not a signature: posting one to the exchange makes nothing.
		const n = await t.nonce();
		const made = await t.call(() =>
			handleClientExchange(
				t.post(
					'/api/v1/clients',
					{ message: t.message(n), signature: GOOD, installation: INSTALLATION, label: 'iPhone' },
					bearer
				),
				t.env,
				t.deps
			)
		);
		expect(made.status).toBe(401);
	});
	it('removes itself, and is then refused with sign_in', async () => {
		const t = await setup();
		const a = await read(await t.signIn());
		const bearer = { authorization: `Bearer ${a.client_token}` };
		const gone = await t.call(() =>
			handleClientRemove(
				t.del(`/api/v1/clients/${a.client_id}`, bearer),
				t.env,
				t.deps,
				a.client_id
			)
		);
		expect(await read(gone)).toEqual({ client_id: a.client_id, removed: true });
		const after = await t.call(() =>
			handleAccount(t.get('/api/v1/account', bearer), t.env, t.deps)
		);
		expect(after.status).toBe(401);
		expect(await read(after)).toMatchObject({ code: 'sign_in' });
	});
	it('expires ninety days after its last use; a use moves it', async () => {
		const t = await setup();
		const a = await read(await t.signIn());
		const bearer = { authorization: `Bearer ${a.client_token}` };
		t.tick(CLIENT_IDLE_MS - 1000);
		expect(
			(await t.call(() => handleAccount(t.get('/api/v1/account', bearer), t.env, t.deps))).status
		).toBe(200);
		t.tick(CLIENT_IDLE_MS - 1000);
		expect(
			(await t.call(() => handleAccount(t.get('/api/v1/account', bearer), t.env, t.deps))).status
		).toBe(200);
		t.tick(CLIENT_IDLE_MS);
		const r = await t.call(() => handleAccount(t.get('/api/v1/account', bearer), t.env, t.deps));
		expect(r.status).toBe(401);
		expect(await read(r)).toMatchObject({ code: 'sign_in', reason: 'client_expired' });
	});
});

describe('GET /api/v1/clients and DELETE /api/v1/clients/{id}, with the address’s session', () => {
	it('lists the address’s own clients, and removes one', async () => {
		const t = await setup();
		const a = await read(await t.signIn());
		const session = await t.session(ALICE);
		const list = await read(
			await t.call(() => handleClientsList(t.get('/api/v1/clients', session), t.env, t.deps))
		);
		expect(list).toMatchObject({
			address: ALICE,
			clients: [{ client_id: a.client_id, label: 'iPhone', app: 'Vela Wallet' }]
		});
		expect(list.clients[0].created_at).toBe(new Date(t.now()).toISOString());
		const bob = await t.session(BOB);
		const bobs = await read(
			await t.call(() => handleClientsList(t.get('/api/v1/clients', bob), t.env, t.deps))
		);
		expect(bobs.clients).toEqual([]);
		const notBobs = await t.call(() =>
			handleClientRemove(t.del(`/api/v1/clients/${a.client_id}`, bob), t.env, t.deps, a.client_id)
		);
		expect(notBobs.status).toBe(404);
		const gone = await t.call(() =>
			handleClientRemove(
				t.del(`/api/v1/clients/${a.client_id}`, session),
				t.env,
				t.deps,
				a.client_id
			)
		);
		expect(gone.status).toBe(200);
		const after = await t.call(() =>
			handleAccount(
				t.get('/api/v1/account', { authorization: `Bearer ${a.client_token}` }),
				t.env,
				t.deps
			)
		);
		expect(after.status).toBe(401);
	});
	it('without a session: sign_in', async () => {
		const t = await setup();
		const r = await t.call(() => handleClientsList(t.get('/api/v1/clients', {}), t.env, t.deps));
		expect(r.status).toBe(401);
	});
});
