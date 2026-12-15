// ELUME-API-001 conformance (spec 111 D16): the API's machine-readable half,
// docs/spec/ELUME-API-001/openapi.json, held to this server.
//
// - The document GET /api/v1/openapi.json serves is the published one, byte for byte in
//   meaning: a change to the API is a change to the specification first (its README §8).
// - Real handler answers, on plain Requests (the real wasm core, the real ledger SQL over
//   node:sqlite, a fake sub3, a fake chain RPC, no network), validate against the document's
//   schema for their path, method and status: inspect, explain, account, config, and the client
//   credential flow (nonce, exchange, list, remove), with their refusals.
//
// The validator is scripts/spec/json-schema.mjs, shared by every interface specification.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Explanation } from '#lib/explain/types.ts';
import { checksummed } from '#lib/airkeys/typed-data.ts';
import { answer } from './api.ts';
import { Ledger } from './ledger.ts';
import { openapi } from './openapi.ts';
import { Sub3, type ElumeEnv } from './sub3.ts';
import {
	configOf,
	handleAccount,
	handleExplain,
	handleInspect,
	resetAnonymousLimits,
	type HandlerDeps
} from './handlers.ts';
import {
	handleClientExchange,
	handleClientNonce,
	handleClientRemove,
	handleClientsList,
	resetClientLimits
} from './clients.ts';
import { clientResources, formatSiwe, siweHash } from './siwe.ts';
import { validatorCallData } from './signature-check.ts';
import { CHAIN_ID, ORIGIN, PRODUCT, SITE, fakeSub3, memoryDb } from './test-helpers.ts';
import { assertSupported, validate } from '../../../../../scripts/spec/json-schema.mjs';

const SPEC = new URL('../../../../../docs/spec/ELUME-API-001/openapi.json', import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const published: any = JSON.parse(readFileSync(SPEC, 'utf8'));

const ALICE = '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe0001';
const GOOD = `0x${'11'.repeat(65)}`;
const RPC = 'https://rpc.chain.test/';
const INSTALLATION = 'AAECAwQFBgcICQoLDA0ODw';
const personalSign = { method: 'personal_sign', params: ['0x48656c6c6f2c20656c756d6521', ALICE] };
const EXPLANATION = {
	locale: 'en',
	lines: [{ text: 'It signs a message.', cites: ['E1'], basis: 'Verified' }]
} as unknown as Explanation;
const offline = vi.fn<typeof fetch>(() => Promise.reject(new Error('no network in tests')));

beforeEach(() => {
	resetAnonymousLimits();
	resetClientLimits();
});

/** Every answer seen, for the summary check that each documented path was exercised. */
const seen = new Set<string>();

/** The answer validates against the document's schema for this path, method and status. */
async function conforms(path: string, method: string, response: Response): Promise<unknown> {
	const operation = published.paths[path]?.[method];
	expect(operation, `${method.toUpperCase()} ${path} is not in ELUME-API-001`).toBeDefined();
	const documented = operation.responses[String(response.status)];
	expect(
		documented,
		`${method.toUpperCase()} ${path} answered an undocumented ${response.status}`
	).toBeDefined();
	const body = await response.clone().json();
	const schema = documented.content?.['application/json']?.schema;
	expect(schema, `${method.toUpperCase()} ${path} ${response.status} has no schema`).toBeDefined();
	const errors = validate(schema, body, {
		root: published,
		path: `${method} ${path} ${response.status}`
	});
	expect(errors, errors.join('\n')).toEqual([]);
	seen.add(`${method} ${path}`);
	return body;
}

describe('the published document', () => {
	it('is what GET /api/v1/openapi.json serves', () => {
		expect(openapi('https://elume.dev')).toEqual(published);
	});

	it('uses only what the validator checks, and every 200 says its shape', () => {
		for (const [name, schema] of Object.entries(published.components.schemas)) {
			expect(() =>
				assertSupported(schema as Record<string, unknown>, published, name)
			).not.toThrow();
		}
		for (const [path, item] of Object.entries(published.paths)) {
			for (const [method, operation] of Object.entries(
				item as Record<string, { responses: Record<string, { content?: unknown }> }>
			)) {
				expect(operation.responses['200']?.content, `${method} ${path} 200`).toBeDefined();
			}
		}
	});
});

async function setup() {
	let clock = Date.UTC(2026, 10, 30, 12);
	const now = () => clock;
	const fake = await fakeSub3(now);
	const db = memoryDb();
	const valid = new Set<string>();
	const fetch: typeof globalThis.fetch = async (input, init) => {
		const url = String(input instanceof Request ? input.url : input);
		if (!url.startsWith(RPC)) {
			const r = await fake.fetch(input, init);
			if (new URL(url).pathname.endsWith('/v1/network')) {
				const body = (await r.json()) as Record<string, unknown>;
				return Response.json({ ...body, addEthereumChain: { rpcUrls: [RPC] } });
			}
			return r;
		}
		const { params } = JSON.parse(String(init?.body));
		return Response.json({
			jsonrpc: '2.0',
			id: 1,
			result: valid.has(params[0].data) ? '0x01' : '0x00'
		});
	};
	const sub3 = new Sub3(
		{ site: SITE, api: SITE, origin: ORIGIN, product: PRODUCT, environment: 'sandbox' },
		{ fetch, keys: fake.keys, now }
	);
	const ledger = new Ledger(db, `${SITE} ${PRODUCT}`, now);
	const env: ElumeEnv = { SUB3_SITE: SITE, SUB3_PRODUCT: PRODUCT, APP_ORIGIN: ORIGIN, DB: db };
	const deps = { dev: false, sub3, ledger, fetch, now } as HandlerDeps & { now: () => number };
	const session = { authorization: `Bearer ${await fake.token(ALICE)}` };
	fake.state.access[ALICE] = {
		membership: { ...fake.membership('pro', 1), cycle: null },
		lifetime: []
	};
	const request = (
		path: string,
		method: string,
		body?: unknown,
		headers: Record<string, string> = {}
	) =>
		new Request(`${ORIGIN}${path}`, {
			method,
			headers: { 'content-type': 'application/json', ...headers },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	return { env, deps, session, request, valid, fake, tick: (ms: number) => (clock += ms) };
}

describe('every answer the API gives conforms to ELUME-API-001', () => {
	it('config, billing off and on', async () => {
		const off = configOf(
			new Request('http://localhost:5198/api/v1/config'),
			{ ELUME_BILLING: 'off' },
			{ dev: false }
		);
		await conforms('/api/v1/config', 'get', Response.json(off));
		const t = await setup();
		await conforms(
			'/api/v1/config',
			'get',
			Response.json(configOf(new Request(`${ORIGIN}/api/v1/config`), t.env, t.deps))
		);
	});

	it('inspect: a report, and its refusals', async () => {
		const offEnv = { ELUME_BILLING: 'off' };
		const post = (body: unknown) =>
			new Request('http://localhost:5198/api/v1/inspect', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(body)
			});
		const ok = await answer(() =>
			handleInspect(post({ request: personalSign }), offEnv, { dev: false, fetch: offline })
		);
		expect(ok.status).toBe(200);
		await conforms('/api/v1/inspect', 'post', ok);
		const bad = await answer(() =>
			handleInspect(post({ nothing: 1 }), offEnv, { dev: false, fetch: offline })
		);
		expect(bad.status).toBe(400);
		await conforms('/api/v1/inspect', 'post', bad);
		const t = await setup();
		const unsigned = await answer(() =>
			handleInspect(t.request('/api/v1/inspect', 'POST', { request: personalSign }), t.env, t.deps)
		);
		expect(unsigned.status).toBe(401);
		await conforms('/api/v1/inspect', 'post', unsigned);
	});

	it('explain: an explanation of a posted report', async () => {
		const inspected = await answer(() =>
			handleInspect(
				new Request('http://localhost:5198/api/v1/inspect', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ request: personalSign })
				}),
				{ ELUME_BILLING: 'off' },
				{ dev: false, fetch: offline }
			)
		);
		const report = (await inspected.json()) as { report: unknown };
		const explain = vi.fn(async () => ({
			explanation: EXPLANATION,
			usage: { calls: [], outcome: 'accepted' }
		}));
		const response = await answer(() =>
			handleExplain(
				new Request('http://localhost:5198/api/v1/explain', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ report: report.report })
				}),
				{ ELUME_BILLING: 'off', openrouter_key: 'k' },
				{ dev: false, explain: explain as never }
			)
		);
		expect(response.status).toBe(200);
		await conforms('/api/v1/explain', 'post', response);
	});

	it('account: the plan, the points and the buy links', async () => {
		const t = await setup();
		const response = await answer(() =>
			handleAccount(t.request('/api/v1/account', 'GET', undefined, t.session), t.env, t.deps)
		);
		expect(response.status).toBe(200);
		const body = (await conforms('/api/v1/account', 'get', response)) as { address: string };
		expect(body.address).toBe(ALICE);
		const unsigned = await answer(() =>
			handleAccount(t.request('/api/v1/account', 'GET'), t.env, t.deps)
		);
		await conforms('/api/v1/account', 'get', unsigned);
	});

	it('client credentials: nonce, the EIP-4361 exchange, the list, removal, and the refusals', async () => {
		const t = await setup();
		const nonceResponse = await answer(() =>
			handleClientNonce(t.request('/api/v1/clients/nonce', 'POST', {}), t.env, t.deps)
		);
		const n = (await conforms('/api/v1/clients/nonce', 'post', nonceResponse)) as {
			nonce: string;
			issuedAt: string;
		};
		const message = formatSiwe({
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
			resources: clientResources(INSTALLATION, 'iPhone')
		});
		t.valid.add(validatorCallData(ALICE, siweHash(message), GOOD));
		const exchange = (body: Record<string, unknown>) =>
			answer(() =>
				handleClientExchange(
					t.request('/api/v1/clients', 'POST', {
						message,
						signature: GOOD,
						installation: INSTALLATION,
						label: 'iPhone',
						...body
					}),
					t.env,
					t.deps
				)
			);
		const signedIn = (await conforms('/api/v1/clients', 'post', await exchange({}))) as {
			client_token: string;
			client_id: string;
		};
		expect(signedIn.client_token).toMatch(/^elume_ct_/);
		// The same nonce again: spent.
		await conforms('/api/v1/clients', 'post', await exchange({}));
		await conforms('/api/v1/clients', 'post', await exchange({ label: '' }));

		const list = await answer(() =>
			handleClientsList(t.request('/api/v1/clients', 'GET', undefined, t.session), t.env, t.deps)
		);
		await conforms('/api/v1/clients', 'get', list);
		const client = { authorization: `Bearer ${signedIn.client_token}` };
		await conforms(
			'/api/v1/clients',
			'get',
			await answer(() =>
				handleClientsList(t.request('/api/v1/clients', 'GET', undefined, client), t.env, t.deps)
			)
		);

		// The client token works on /account as the address's session does.
		await conforms(
			'/api/v1/account',
			'get',
			await answer(() =>
				handleAccount(t.request('/api/v1/account', 'GET', undefined, client), t.env, t.deps)
			)
		);

		const path = `/api/v1/clients/${signedIn.client_id}`;
		const remove = (headers: Record<string, string>, id = signedIn.client_id) =>
			answer(() =>
				handleClientRemove(
					t.request(`/api/v1/clients/${id}`, 'DELETE', undefined, headers),
					t.env,
					t.deps,
					id
				)
			);
		await conforms(
			'/api/v1/clients/{client_id}',
			'delete',
			await remove(client, 'cl_0123456789abcdef0123456789abcdef')
		);
		await conforms('/api/v1/clients/{client_id}', 'delete', await remove(client));
		expect(path).toContain('cl_');
		await conforms('/api/v1/clients/{client_id}', 'delete', await remove(t.session));
	});

	it('every documented operation was exercised', () => {
		for (const [path, item] of Object.entries(published.paths)) {
			for (const method of Object.keys(item as object)) {
				if (path === '/api/v1/tables.json') continue;
				expect(seen.has(`${method} ${path}`), `${method} ${path} was not exercised`).toBe(true);
			}
		}
	});
});
