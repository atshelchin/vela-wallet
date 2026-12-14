// The /api/v1 handlers end to end on plain Requests: the real wasm core, the
// real ledger SQL (node:sqlite), a fake sub3 and a fake AI layer. No network.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ExplainError, type AiUsage, type Explanation } from '#lib/explain/types.ts';
import {
	DEFAULT_MODEL,
	DEFAULT_READER_MODEL,
	DEFAULT_VERIFIER_MODEL
} from '#lib/server/ai/index.ts';
import { AiUsageLog, memoryRuns } from './ai-usage.ts';
import { Ledger } from './ledger.ts';
import { DEV_USER } from './pricing.ts';
import { Turnstile } from './engine.ts';
import { Sub3, type ElumeEnv } from './sub3.ts';
import {
	configOf,
	configWithPrices,
	handleAccount,
	handleAiUsage,
	handleExplain,
	handleInspect,
	resetAnonymousLimits,
	type HandlerDeps
} from './handlers.ts';
import { answer } from './api.ts';
import { ORIGIN, PRODUCT, SITE, fakeSub3, memoryDb } from './test-helpers.ts';

const ALICE = `0x${'aa'.repeat(20)}`;
// Test reads of our own JSON answers.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const read = (response: Response): Promise<any> => response.json();
const personalSign = {
	method: 'personal_sign',
	params: ['0x48656c6c6f2c20656c756d6521', ALICE]
};
type Explain = NonNullable<HandlerDeps['explain']>;

/** A report this server's engine produced offline (billing off), to post to /explain. */
const offlineReport = async () =>
	(
		await read(
			await answer(() =>
				handleInspect(
					post('/api/v1/inspect', { request: personalSign }, {}, 'http://localhost:5198'),
					{ ELUME_BILLING: 'off' },
					{ dev: false, fetch: offline }
				)
			)
		)
	).report;

// The per-IP brake counts refused callers module-wide: each test starts clean.
beforeEach(() => resetAnonymousLimits());

const offline = vi.fn<typeof fetch>(() => Promise.reject(new Error('no network in tests')));

const post = (
	path: string,
	body: unknown,
	headers: Record<string, string> = {},
	host = 'https://elume.test'
) =>
	new Request(`${host}${path}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body: typeof body === 'string' ? body : JSON.stringify(body)
	});

const usage = (outcome: AiUsage['outcome'], cost: number | null = 0.0012): AiUsage => ({
	calls: [
		{
			step: 'writer',
			turn: 1,
			model: 'deepseek/deepseek-v4.1-flash',
			provider: 'DeepSeek',
			generationId: 'gen-1',
			promptTokens: 1000,
			completionTokens: 200,
			reasoningTokens: 50,
			cachedTokens: 0,
			costUsd: cost,
			ms: 900,
			ok: true,
			error: null
		}
	],
	turns: 1,
	promptTokens: 1000,
	completionTokens: 200,
	reasoningTokens: 50,
	cachedTokens: 0,
	costUsd: cost,
	unpricedCalls: cost === null ? 1 : 0,
	ms: 900,
	outcome
});
const EXPLANATION = {
	locale: 'en',
	headline: { text: 'x', cites: ['E1'], basis: 'Verified' }
} as unknown as Explanation;

async function paid(overrides: Partial<HandlerDeps> = {}) {
	const fake = await fakeSub3();
	const db = memoryDb();
	const sub3 = new Sub3(
		{ site: SITE, api: SITE, origin: ORIGIN, product: PRODUCT, environment: 'sandbox' },
		{ fetch: fake.fetch, keys: fake.keys }
	);
	// The ledger keeps the handlers' clock (the 24-hour rule compares its times with it).
	const ledger = new Ledger(db, `${SITE} ${PRODUCT}`, overrides.now ?? (() => Date.now()));
	const env: ElumeEnv = {
		SUB3_SITE: SITE,
		SUB3_PRODUCT: PRODUCT,
		APP_ORIGIN: ORIGIN,
		DB: db,
		openrouter_key: 'k'
	};
	const aiLog = new AiUsageLog(db);
	const deps: HandlerDeps = { dev: false, sub3, ledger, fetch: offline, aiLog, ...overrides };
	const auth = { authorization: `Bearer ${await fake.token(ALICE)}` };
	// An active plan whose cycle gives no plan points: pack points are spendable (a pack
	// tops up a plan), and every point a test sees comes from packs. Tests of the plan's
	// own points, and of no plan, set the access themselves.
	fake.state.access[ALICE] = {
		membership: { ...fake.membership('pro', 1), cycle: null },
		lifetime: []
	};
	const call = (handler: typeof handleInspect, request: Request, e: ElumeEnv = env) =>
		answer(() => handler(request, e, deps));
	return { fake, db, sub3, ledger, env, deps, auth, call };
}

describe('fail closed', () => {
	it('answers 503 not_configured on paid endpoints with nothing set', async () => {
		for (const [handler, path, body] of [
			[handleInspect, '/api/v1/inspect', { request: personalSign }],
			[handleExplain, '/api/v1/explain', { report: { kind: 'Classified', value: {} } }]
		] as const) {
			const response = await answer(() => handler(post(path, body), {}, { dev: false }));
			// Who asks is settled before the body is read (u23 F18): explain too answers 503 here,
			// as it answers 401 without a valid token, whatever the body.
			expect(response.status).toBe(503);
		}
		const account = await answer(() =>
			handleAccount(new Request('https://elume.test/api/v1/account'), {}, { dev: false })
		);
		expect(account.status).toBe(503);
		expect(await read(account)).toMatchObject({ code: 'not_configured' });
		const inspect = await answer(() =>
			handleInspect(post('/api/v1/inspect', { request: personalSign }), {}, { dev: false })
		);
		expect(await read(inspect)).toMatchObject({
			code: 'not_configured',
			reason: 'SUB3_PRODUCT is not set'
		});
		expect(inspect.headers.get('access-control-allow-origin')).toBe('*');
	});

	it('refuses ELUME_BILLING=off on a public host', async () => {
		const response = await answer(() =>
			handleInspect(
				post('/api/v1/inspect', { request: personalSign }),
				{ ELUME_BILLING: 'off' },
				{ dev: false }
			)
		);
		expect(response.status).toBe(503);
	});

	it('publishes the configured audience, and says when this request came in on another origin', () => {
		const env = { SUB3_PRODUCT: PRODUCT, APP_ORIGIN: ORIGIN, DB: {} };
		const at = (origin: string) =>
			configOf(new Request(`${origin}/api/v1/config`), env, { dev: false }).sub3;
		expect(at(ORIGIN)).toMatchObject({
			audience: ORIGIN,
			requestOrigin: ORIGIN,
			originMismatch: false
		});
		expect(at('https://preview.elume.test')).toMatchObject({
			audience: ORIGIN,
			origin: ORIGIN,
			requestOrigin: 'https://preview.elume.test',
			originMismatch: true
		});
	});

	it('publishes every host an inspection can contact', () => {
		const { hosts } = configOf(new Request('https://elume.test/api/v1/config'), {}, { dev: false });
		expect(hosts.map((h) => h.host)).toEqual(
			expect.arrayContaining(['sourcify.dev', 'api.cow.fi', 'openrouter.ai'])
		);
	});

	it('publishes the AI configuration: enabled, provider, writer, verifier and reader models', () => {
		const ai = (env: ElumeEnv) =>
			configOf(new Request('https://elume.test/api/v1/config'), env, { dev: false }).ai;
		expect(ai({ openrouter_key: 'k' })).toEqual({
			enabled: true,
			provider: 'openrouter',
			writer: DEFAULT_MODEL,
			verifier: DEFAULT_VERIFIER_MODEL,
			reader: DEFAULT_READER_MODEL
		});
		expect(
			ai({
				openrouter_key: ' ',
				ELUME_AI_MODEL: 'a/writer',
				ELUME_AI_VERIFIER_MODEL: 'b/checker',
				ELUME_AI_READER_MODEL: 'c/reader'
			})
		).toEqual({
			enabled: false,
			provider: 'openrouter',
			writer: 'a/writer',
			verifier: 'b/checker',
			reader: 'c/reader'
		});
		// Overriding the writer moves neither of the others: each keeps its own default.
		expect(ai({ ELUME_AI_MODEL: 'a/writer' })).toMatchObject({
			verifier: DEFAULT_VERIFIER_MODEL,
			reader: DEFAULT_READER_MODEL
		});
	});

	it('publishes the unconfigured state honestly', () => {
		expect(
			configOf(new Request('https://elume.test/api/v1/config'), {}, { dev: false })
		).toMatchObject({
			billing: 'unconfigured',
			sub3: null,
			ai: {
				enabled: false,
				provider: 'openrouter',
				writer: DEFAULT_MODEL,
				verifier: DEFAULT_VERIFIER_MODEL,
				reader: DEFAULT_READER_MODEL
			},
			// One unit, one rule: the single price, the plan's points, the repeat window.
			prices: { unit: 'point', perRequest: 1, planPoints: 300, sameRequestHours: 24 }
		});
		const prices = configOf(new Request('https://elume.test/api/v1/config'), {}, { dev: false })
			.prices as Record<string, unknown>;
		for (const gone of ['inspect', 'explain', 'inspectExplain'])
			expect(prices).not.toHaveProperty(gone);
	});
});

describe('ELUME_BILLING=off (local development)', () => {
	it('runs inspect for the fixed dev identity, free, labelled as a server run', async () => {
		const response = await answer(() =>
			handleInspect(
				post('/api/v1/inspect', { request: personalSign }, {}, 'http://localhost:5198'),
				{ ELUME_BILLING: 'off' },
				{ dev: false, fetch: offline }
			)
		);
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(body.report.kind).toBe('Classified');
		expect(body.evidence.length).toBeGreaterThan(0);
		expect(body.explanation).toBeNull();
		expect(body.meta).toMatchObject({
			complete: true,
			pending: [],
			ranOn: 'server',
			sources: 'trusted-channel',
			charged: { kind: 'free', points: 0, reason: 'billing_off', left: null }
		});
		const account = await answer(() =>
			handleAccount(
				new Request('http://localhost:5198/api/v1/account'),
				{ ELUME_BILLING: 'off' },
				{ dev: false }
			)
		);
		expect(await read(account)).toMatchObject({ address: DEV_USER, billing: 'off', points: null });
	});
});

describe('validation', () => {
	it('refuses unknown fields, non-https RPCs, bad bodies and oversize bodies', async () => {
		const { call, auth } = await paid();
		const cases: [unknown, number][] = [
			[{ request: personalSign, extra: 1 }, 400],
			[{ request: personalSign, rpc: 'http://node.example' }, 400],
			[{ request: personalSign, at: 'yesterday' }, 400],
			[{ request: 42 }, 400],
			['not json', 400],
			[{ request: 'x'.repeat(300 * 1024) }, 413]
		];
		for (const [body, status] of cases) {
			const response = await call(handleInspect, post('/api/v1/inspect', body, auth));
			expect(response.status, JSON.stringify(body).slice(0, 60)).toBe(status);
		}
	});

	it('takes every shape the paste box takes, as an object as well as its text: a bare EIP-7702 authorization too', async () => {
		const tuple = {
			chainId: '0x1',
			address: '0x63c0c19a282a1B52b07dD5a65b58948A07DAE32B',
			nonce: '0x5a3'
		};
		const bareTx = {
			from: ALICE,
			to: '0x000000000000000000000000000000000000dEaD',
			value: '0x0',
			data: '0x',
			chainId: '0x1'
		};
		const shapes: [string, unknown][] = [
			['an authorization tuple', tuple],
			['an authorization list of one', { authorizationList: [tuple] }],
			['wallet_signAuthorization', { method: 'wallet_signAuthorization', params: [tuple] }],
			['a bare transaction', bareTx],
			['a request in a one-item array', [personalSign]]
		];
		const inspect = (request: unknown) =>
			answer(() =>
				handleInspect(
					post('/api/v1/inspect', { request }, {}, 'http://localhost:5198'),
					{ ELUME_BILLING: 'off' },
					{ dev: false, fetch: offline }
				)
			);
		for (const [name, request] of shapes) {
			const asObject = await inspect(request);
			expect(asObject.status, name).toBe(200);
			const asText = await inspect(JSON.stringify(request));
			expect(asText.status, name).toBe(200);
			const [a, b] = [await read(asObject), await read(asText)];
			expect(a.report.kind, name).toBe('Classified');
			expect(a.report.value.kind, name).toBe(b.report.value.kind);
		}
		// Shapes no request has stay refused before the core: a number, an empty object, two items.
		for (const request of [42, {}, [personalSign, personalSign], { method: 7 }]) {
			expect((await inspect(request)).status, JSON.stringify(request)).toBe(400);
		}
	}, 60_000);

	it('401s without a token or with a token for another origin', async () => {
		const { call, fake } = await paid();
		expect(
			(await call(handleInspect, post('/api/v1/inspect', { request: personalSign }))).status
		).toBe(401);
		const other = {
			authorization: `Bearer ${await fake.token(ALICE, { audience: 'https://elsewhere.example' })}`
		};
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, other)
		);
		expect(response.status).toBe(401);
		expect(await read(response)).toMatchObject({ code: 'sign_in' });
	});
});

describe('paying', () => {
	it('402s with sub3’s x402 purchase links, then serves the retry once the pack is bought', async () => {
		const { call, auth, fake, ledger } = await paid();
		const first = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect(first.status).toBe(402);
		const body = await read(first);
		// A plan is active and no points are left: a point pack, never the plan again.
		expect(body).toMatchObject({
			code: 'payment_required',
			reason: 'no_points',
			error: expect.stringMatching(/^No points left: buy a point pack/),
			needed: 1,
			left: 0,
			frozen: 0,
			pending: 0,
			purchase: [
				{
					item: 'credits',
					price: '1.00',
					points: '100',
					url: `${SITE}/v1/x402/${PRODUCT}/credits?user=${ALICE}`
				}
			],
			checkout: [{ item: 'credits', points: '100', url: expect.stringContaining('/checkout?') }],
			subscribe: []
		});
		// Only active packs are offered.
		expect(body.purchase.map((p: { item: string }) => p.item)).toEqual(['credits']);

		// A payment still confirming: 402 says so (wait, do not pay again).
		fake.state.orders.push(fake.order(ALICE, { confirmed: false }));
		await new Promise((r) => setTimeout(r, 2100)); // past the per-user sync throttle
		const waiting = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect(waiting.status).toBe(402);
		expect(await read(waiting)).toMatchObject({ pending: 1 });

		// Confirmed (as after sub3's x402 200): the retry credits it once and is served.
		fake.state.orders[0].confirmed = true;
		await new Promise((r) => setTimeout(r, 2100));
		const paidRun = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect(paidRun.status).toBe(200);
		expect((await read(paidRun)).meta.charged).toEqual({
			kind: 'pack',
			points: 1,
			left: 99,
			frozen: 0
		});
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(99);
	}, 15_000);

	it('spends the plan’s points before pack points, one point a request', async () => {
		const { call, auth, fake, ledger } = await paid();
		// One membership: made twice, its times could fall on two sides of a second.
		const membership = fake.membership('pro', 1);
		fake.state.access[ALICE] = { membership, lifetime: [] };
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect((await read(response)).meta.charged).toEqual({
			kind: 'plan',
			points: 1,
			left: 299 + 5,
			frozen: 0
		});
		const account = await read(
			await call(handleAccount, new Request('https://elume.test/api/v1/account', { headers: auth }))
		);
		expect(account.points).toEqual({
			left: 304,
			plan: { left: 299, used: 1, quota: 300, ends: membership.cycle!.end },
			pack: 5,
			frozen: 0
		});
		expect(account).not.toHaveProperty('allowance');
		expect(account).not.toHaveProperty('credits');
	});

	it('charges the same one point with or without explain', async () => {
		const explain = vi.fn<Explain>(async () => ({
			explanation: EXPLANATION,
			usage: usage('accepted')
		}));
		const { call, auth, fake, ledger } = await paid({ explain });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const plain = await read(
			await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, auth))
		);
		const other = { method: 'personal_sign', params: ['0x4f74686572', ALICE] };
		const explained = await read(
			await call(handleInspect, post('/api/v1/inspect', { request: other, explain: true }, auth))
		);
		expect(plain.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 4 });
		expect(explained.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 3 });
		expect(explain).toHaveBeenCalledTimes(1);
	});

	describe('a pack tops up a plan', () => {
		it('without a plan: 402 no_plan offers the plan only, and says how many pack points wait for it', async () => {
			const { call, auth, fake, ledger } = await paid();
			fake.state.access[ALICE] = { membership: null, lifetime: [] };
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '7' });
			const response = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign }, auth)
			);
			expect(response.status).toBe(402);
			const body = await read(response);
			expect(body).toMatchObject({
				code: 'payment_required',
				reason: 'no_plan',
				error: expect.stringMatching(/^No active plan: .*subscribe first.*your 7 pack points/),
				left: 0,
				frozen: 7,
				purchase: [],
				checkout: [],
				subscribe: [{ item: 'pro', url: expect.stringContaining('/checkout?') }]
			});
			// Frozen, never taken.
			expect((await ledger.balances(ALICE, null, 0, false)).pack).toBe(7);
		});

		it('the account offers no pack link without a plan; a pack paid anyway is credited, frozen', async () => {
			const { call, auth, fake } = await paid();
			fake.state.access[ALICE] = { membership: null, lifetime: [] };
			const accountOf = async () =>
				read(
					await call(
						handleAccount,
						new Request('https://elume.test/api/v1/account?fresh=1', { headers: auth })
					)
				);
			const before = await accountOf();
			expect(before.purchase.packs).toEqual([
				expect.objectContaining({ item: 'credits', needsPlan: true, url: null, x402: null })
			]);
			expect(before.purchase.subscribe[0]).toMatchObject({ item: 'pro' });
			// Bought anyway (a stale page, a direct link, a plan that lapsed meanwhile): sub3 confirms it.
			fake.state.orders.push(fake.order(ALICE, { credits: '100' }));
			const after = await accountOf();
			expect(after.points).toEqual({ left: 0, plan: null, pack: 100, frozen: 100 });
			const refused = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign }, auth)
			);
			expect(refused.status).toBe(402);
			expect(await read(refused)).toMatchObject({ reason: 'no_plan', frozen: 100 });

			// A plan again: the frozen points spend (after the plan's own points).
			fake.state.access[ALICE] = {
				membership: { ...fake.membership('pro', 1), cycle: null },
				lifetime: []
			};
			const served = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign }, auth)
			);
			expect(served.status).toBe(200);
			expect((await read(served)).meta.charged).toEqual({
				kind: 'pack',
				points: 1,
				left: 99,
				frozen: 0
			});
			const member = await accountOf();
			expect(member.purchase.packs[0]).toMatchObject({
				needsPlan: false,
				url: expect.stringContaining('/checkout?')
			});
		});

		it('a plan bought meanwhile is read fresh before a 402', async () => {
			const { call, auth, fake, ledger } = await paid();
			fake.state.access[ALICE] = { membership: null, lifetime: [] };
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '3' });
			// The access answer is cached; the plan arrives right after.
			await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, auth));
			fake.state.access[ALICE] = { membership: fake.membership('pro', 1), lifetime: [] };
			const response = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign }, auth)
			);
			expect(response.status).toBe(200);
			expect((await read(response)).meta.charged).toMatchObject({ kind: 'plan', points: 1 });
		});
	});

	describe('the same request, once per account and 24 hours', () => {
		const BOB = `0x${'bb'.repeat(20)}`;
		const accepted = vi.fn<Explain>(async () => ({
			explanation: EXPLANATION,
			usage: usage('accepted')
		}));

		it('inspect: asking again is free and says so; another request is charged', async () => {
			let now = Date.now();
			const { call, auth, fake, ledger } = await paid({ now: () => now });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const ask = async (request: unknown, body: Record<string, unknown> = {}) =>
				read(await call(handleInspect, post('/api/v1/inspect', { request, ...body }, auth)));
			expect((await ask(personalSign)).meta.charged).toMatchObject({ kind: 'pack', points: 1 });
			// The same request as text, the other shape: the same normalised request.
			const again = await ask(JSON.stringify(personalSign), { fields: 'gist' });
			expect(again.meta.charged).toMatchObject({
				kind: 'free',
				points: 0,
				reason: 'already_counted',
				left: 4
			});
			// Another state moment is another request.
			expect((await ask(personalSign, { at: 123 })).meta.charged).toMatchObject({ points: 1 });
			// Another request.
			const other = { method: 'personal_sign', params: ['0x4f74686572', ALICE] };
			expect((await ask(other)).meta.charged).toMatchObject({ points: 1 });
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(2);
			// After 24 hours it is charged again.
			now += 24 * 3_600_000 + 1;
			expect((await ask(personalSign)).meta.charged).toMatchObject({ points: 1 });
		});

		it('another account’s charge never makes a run free', async () => {
			const { call, auth, fake, ledger, deps, env } = await paid();
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			await ledger.creditReceipt({ ...fake.order(BOB), credits: '5' });
			fake.state.access[BOB] = {
				membership: { ...fake.membership('pro', 1), cycle: null },
				lifetime: []
			};
			await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, auth));
			const bob = { authorization: `Bearer ${await fake.token(BOB)}` };
			const response = await answer(() =>
				handleInspect(post('/api/v1/inspect', { request: personalSign }, bob), env, deps)
			);
			expect((await read(response)).meta.charged).toMatchObject({ kind: 'pack', points: 1 });
			expect((await ledger.balances(BOB, null, 0, true)).pack).toBe(4);
		});

		it('explain: the other language and a reload are free, after inspect too; a request that cannot be pinned is charged', async () => {
			const { call, auth, fake, ledger } = await paid({ explain: accepted });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const report = await offlineReport();
			const explainOf = async (body: Record<string, unknown>) =>
				read(await call(handleExplain, post('/api/v1/explain', { report, ...body }, auth)));
			expect((await explainOf({ locale: 'en' })).charged).toMatchObject({
				kind: 'pack',
				points: 1,
				left: 4
			});
			for (const body of [{ locale: 'zh' }, { locale: 'en', at: 'latest' }]) {
				expect((await explainOf(body)).charged).toMatchObject({
					kind: 'free',
					points: 0,
					reason: 'already_counted'
				});
			}
			// The same request through inspect: counted already.
			const inspected = await read(
				await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, auth))
			);
			expect(inspected.meta.charged).toMatchObject({ reason: 'already_counted' });
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
			// A report with nothing that pins its request down is a new request each time.
			const bare = {
				...report,
				value: { ...report.value, digests: { rows: [], gaps: [] }, request: null }
			};
			const first = await read(
				await call(handleExplain, post('/api/v1/explain', { report: bare }, auth))
			);
			expect(first.charged).toMatchObject({ points: 1 });
		});
	});

	it('does not charge a request the core cannot classify', async () => {
		const { call, auth, fake, ledger } = await paid();
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: { method: 'eth_frobnicate', params: [] } }, auth)
		);
		expect(response.status).toBe(400);
		expect((await read(response)).report.kind).toBe('Failed');
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
	});

	it('an unexpected exception in the AI layer is an unfaithful explanation, never a failed inspection', async () => {
		const explain = vi.fn(async () => {
			throw new Error('boom');
		});
		const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
		);
		error.mockRestore();
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(body.explanation).toBeNull();
		expect(body.meta.explanationError).toMatchObject({ code: 'unfaithful' });
		// Only the inspection is charged.
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
		expect(db.raw.prepare('SELECT outcome, charged_kind FROM ai_runs').get()).toMatchObject({
			outcome: 'unfaithful',
			charged_kind: 'none'
		});
	});

	it('charges once per Idempotency-Key', async () => {
		const { call, auth, fake, ledger } = await paid();
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const headers = { ...auth, 'idempotency-key': 'agent-run-0001' };
		expect(
			(await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, headers)))
				.status
		).toBe(200);
		// The same call again (same key, same body) is this account's stored response: the same
		// answer, charged once. (It was a 409 before responses were stored.)
		const again = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, headers)
		);
		expect(again.status).toBe(200);
		expect((await read(again)).meta.stored).toMatchObject({ madeAt: expect.any(Number) });
		// The key with another body is still refused.
		const other = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, fields: 'gist' }, headers)
		);
		expect(other.status).toBe(409);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
	});

	it('treats a sub3 outage as unknown (503), never as unpaid (402)', async () => {
		const { call, auth, fake } = await paid();
		await fake.token(ALICE);
		fake.state.fail = true;
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect(response.status).toBe(503);
	});
});

describe('explanations and their cost', () => {
	const report = async () => {
		const run = await answer(() =>
			handleInspect(
				post('/api/v1/inspect', { request: personalSign }, {}, 'http://localhost:5198'),
				{ ELUME_BILLING: 'off' },
				{ dev: false, fetch: offline }
			)
		);
		return (await read(run)).report;
	};

	it('charges an accepted explanation and records its cost', async () => {
		const explain = vi.fn(async () => ({ explanation: EXPLANATION, usage: usage('accepted') }));
		const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleExplain,
			post('/api/v1/explain', { report: await report(), locale: 'zh' }, auth)
		);
		expect(response.status).toBe(200);
		const body = await read(response);
		// One point for the explanation made, whatever the language.
		expect(body.charged).toEqual({ kind: 'pack', points: 1, left: 4, frozen: 0 });
		expect(body.evidence.length).toBeGreaterThan(0);
		const run = db.raw.prepare('SELECT * FROM ai_runs').get() as Record<string, unknown>;
		expect(run).toMatchObject({
			user: ALICE,
			route: 'explain',
			locale: 'zh',
			outcome: 'accepted',
			prompt_tokens: 1000,
			completion_tokens: 200,
			reasoning_tokens: 50,
			cost_usd: 0.0012,
			charged_kind: 'pack',
			charged_amount: 1
		});
		const calls = db.raw.prepare('SELECT * FROM ai_calls').all() as Record<string, unknown>[];
		expect(calls).toHaveLength(1);
		expect(calls[0]).toMatchObject({
			model: 'deepseek/deepseek-v4.1-flash',
			generation_id: 'gen-1',
			ok: 1
		});
		// Privacy: no text of the report or the explanation is stored.
		expect(JSON.stringify(run)).not.toContain('Hello');
	});

	it.each([
		['unfaithful', 502],
		['upstream', 503],
		['too_large', 413]
	] as const)(
		'an %s explanation is %i, not charged, and recorded with its full cost',
		async (code, status) => {
			const explain = vi.fn(async () => {
				throw new ExplainError(code, code, { usage: usage(code, 0.003) });
			});
			const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const response = await call(
				handleExplain,
				post('/api/v1/explain', { report: await report() }, auth)
			);
			expect(response.status).toBe(status);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
			expect(
				db.raw.prepare('SELECT outcome, cost_usd, charged_kind FROM ai_runs').get()
			).toMatchObject({
				outcome: code,
				cost_usd: 0.003,
				charged_kind: 'none'
			});
		}
	);

	it('a provider refusal is a 503 whose body, usage record and log carry the typed reason; nothing charged', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const refused = {
			...usage('upstream', 0.004),
			calls: [
				{ ...usage('upstream', 0.004).calls[0], step: 'writer' as const },
				{
					...usage('upstream', 0.004).calls[0],
					step: 'verifier' as const,
					ok: false,
					costUsd: null,
					error: 'HTTP 403: This model is not available in your region.'
				}
			]
		};
		const explain = vi.fn(async () => {
			throw new ExplainError('upstream', 'the model provider refused the request (403)', {
				usage: refused,
				reason: 'provider_refused_region'
			});
		});
		const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleExplain,
			post('/api/v1/explain', { report: await report() }, auth)
		);
		expect(response.status).toBe(503);
		const body = await read(response);
		expect(body).toMatchObject({ code: 'upstream', reason: 'provider_refused_region' });
		expect(body.error).toMatch(/region/);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
		expect(
			db.raw.prepare('SELECT outcome, reason, charged_kind, charged_amount FROM ai_runs').get()
		).toMatchObject({
			outcome: 'upstream',
			reason: 'provider_refused_region',
			charged_kind: 'none',
			charged_amount: 0
		});
		const line = JSON.parse(String(warn.mock.calls.at(-1)?.[0]));
		expect(line).toMatchObject({
			event: 'ai_failed',
			code: 'upstream',
			reason: 'provider_refused_region',
			calls: ['writer:ok', 'verifier:HTTP 403: This model is not available in your region.']
		});
		// No secret in it: the line names steps and status words only.
		expect(JSON.stringify(line)).not.toMatch(/Bearer|sk-|key/i);
		warn.mockRestore();
	});

	it('a deadline cut is recorded and answered as `deadline`', async () => {
		const explain = vi.fn(() => new Promise<never>(() => {}));
		const { call, auth, fake, ledger, db } = await paid({
			explain: explain as never,
			explainDeadlineMs: 50
		});
		vi.spyOn(console, 'warn').mockImplementation(() => {});
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleExplain,
			post('/api/v1/explain', { report: await report() }, auth)
		);
		expect(response.status).toBe(503);
		expect(await read(response)).toMatchObject({ code: 'upstream', reason: 'deadline' });
		expect(db.raw.prepare('SELECT outcome, reason FROM ai_runs').get()).toMatchObject({
			outcome: 'timeout',
			reason: 'deadline'
		});
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
	});

	it('inspect + explain: a failed explanation keeps the report and charges only the inspection', async () => {
		const explain = vi.fn(async () => {
			throw new ExplainError('unfaithful', 'x', { usage: usage('unfaithful') });
		});
		const { call, auth, fake, ledger } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
		);
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(body.explanation).toBeNull();
		expect(body.meta.explanationError).toMatchObject({ code: 'unfaithful' });
		expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 4 });
	});

	it('logs to memory (and a structured line) when billing is off and D1 has no tables', async () => {
		const log = vi.spyOn(console, 'log').mockImplementation(() => {});
		const before = memoryRuns().length;
		const explain = vi.fn(async () => ({ explanation: EXPLANATION, usage: usage('accepted') }));
		const response = await answer(() =>
			handleExplain(
				post(
					'/api/v1/explain',
					{
						report: {
							kind: 'Classified',
							value: {
								method: 'personal_sign',
								kind: 'x',
								scope: 'x',
								facts: [],
								risks: [],
								effects: [],
								inferences: [],
								contracts: [],
								readable: []
							}
						}
					},
					{},
					'http://localhost:5198'
				),
				{ ELUME_BILLING: 'off', openrouter_key: 'k' },
				{ dev: false, explain: explain as never }
			)
		);
		expect(response.status).toBe(200);
		expect(memoryRuns().length).toBe(before + 1);
		expect(memoryRuns().at(-1)).toMatchObject({ user: null, outcome: 'accepted' });
		expect(log.mock.calls.some(([line]) => String(line).includes('"event":"ai_run"'))).toBe(true);
		log.mockRestore();
	});

	it('reports costs to an admin only, and does not exist without ELUME_ADMINS', async () => {
		const explain = vi.fn(async () => ({
			explanation: EXPLANATION,
			usage: usage('accepted', 0.002)
		}));
		const { call, auth, fake, ledger, env } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		await call(handleExplain, post('/api/v1/explain', { report: await report() }, auth));
		const get = (query: string) =>
			new Request(`https://elume.test/api/v1/admin/ai-usage${query}`, { headers: auth });
		expect((await call(handleAiUsage, get(''))).status).toBe(404);
		expect(
			(
				await call(handleAiUsage, get(''), {
					...env,
					ELUME_ADMINS: `0x${'bb'.repeat(20)}`
				} as ElumeEnv)
			).status
		).toBe(404);
		const admin = { ...env, ELUME_ADMINS: ALICE } as ElumeEnv;
		const daily = await read(await call(handleAiUsage, get('?group=day'), admin));
		expect(daily.totals).toMatchObject({
			runs: 1,
			accepted: 1,
			promptTokens: 1000,
			costUsd: 0.002,
			costPerAccepted: 0.002
		});
		expect(daily.groups).toHaveLength(1);
		const byModel = await read(await call(handleAiUsage, get('?group=model'), admin));
		expect(byModel.groups[0]).toMatchObject({
			key: 'deepseek/deepseek-v4.1-flash',
			calls: 1,
			costUsd: 0.002
		});
	});
});

describe('review fixes', () => {
	it('gives the charge back when settling fails, instead of keeping it', async () => {
		const { call, auth, fake, ledger } = await paid();
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const finish = ledger.finish.bind(ledger);
		let calls = 0;
		ledger.finish = async (...args) => {
			if (calls++ === 0) throw new Error('D1 is down for a moment');
			return finish(...args);
		};
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, auth)
		);
		expect(response.status).toBe(500);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
		error.mockRestore();
	});

	it('refunds a lost reservation on the next request, so its key is not 409 forever', async () => {
		const { call, auth, fake, ledger, db } = await paid();
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const body = JSON.stringify({ request: personalSign });
		// A run reserved 10 minutes ago whose request died before settling.
		const past = new Ledger(db, `${SITE} ${PRODUCT}`, () => Date.now() - 10 * 60_000);
		const { sha256Hex } = await import('./api.ts');
		await past.reserve({
			user: ALICE,
			id: 'agent-run-lost1',
			fingerprint: await sha256Hex(body),
			member: true,
			cycle: null,
			quota: 0
		});
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const retry = await call(
			handleInspect,
			post('/api/v1/inspect', body, { ...auth, 'idempotency-key': 'agent-run-lost1' })
		);
		warn.mockRestore();
		expect(retry.status).toBe(200);
		expect((await read(retry)).meta.charged).toMatchObject({ points: 1, left: 4 });
	});

	it('stops explaining for free after 10 failed verifications in an hour (429, truthful Retry-After)', async () => {
		const explain = vi.fn(async () => {
			throw new ExplainError('unfaithful', 'x', { usage: usage('unfaithful') });
		});
		let now = Date.now();
		const { call, auth, fake, ledger } = await paid({ explain: explain as never, now: () => now });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '50' });
		const report = await offlineReport();
		const first = now;
		for (let i = 0; i < 10; i++) {
			expect((await call(handleExplain, post('/api/v1/explain', { report }, auth))).status).toBe(
				502
			);
			now += 60_000;
		}
		const limited = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(limited.status).toBe(429);
		// Free again one hour after the oldest of the ten, to the second.
		const expected = Math.ceil((first + 3_600_000 - now) / 1000);
		expect(Number(limited.headers.get('retry-after'))).toBe(expected);
		expect(await read(limited)).toMatchObject({ code: 'rate_limited', retryAfter: expected });
		expect(explain).toHaveBeenCalledTimes(10);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(50);
		now = first + 3_600_000;
		expect((await call(handleExplain, post('/api/v1/explain', { report }, auth))).status).toBe(502);
	});

	it('provider failures (upstream) are ours: they never count toward the failure limit', async () => {
		let failing = true;
		const explain = vi.fn(async () => {
			if (failing) throw new ExplainError('upstream', 'HTTP 403', { usage: usage('upstream') });
			return { explanation: EXPLANATION, usage: usage('accepted') };
		});
		const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '50' });
		const report = await offlineReport();
		for (let i = 0; i < 12; i++) {
			expect((await call(handleExplain, post('/api/v1/explain', { report }, auth))).status).toBe(
				503
			);
		}
		failing = false;
		const ok = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(ok.status).toBe(200);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
		// No lock is left behind by the failures.
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM locks').get()).toMatchObject({ n: 0 });
	});

	it('runs one explanation at a time per user; inspect still answers with the report', async () => {
		const explain = vi.fn(async () => ({ explanation: EXPLANATION, usage: usage('accepted') }));
		const { call, auth, fake, ledger } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '50' });
		await ledger.acquire(ALICE, 'explain', 'another-request', 60_000);
		const busy = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
		);
		expect(busy.status).toBe(200);
		const body = await read(busy);
		expect(body.report.kind).toBe('Classified');
		expect(body.explanation).toBeNull();
		expect(body.meta.explanationError).toMatchObject({ code: 'rate_limited' });
		// When the other one's lock runs out at the latest: never longer than the lock.
		expect(body.meta.explanationError.retryAfter).toBeGreaterThan(0);
		expect(body.meta.explanationError.retryAfter).toBeLessThanOrEqual(60);
		expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 49 });
		expect(explain).not.toHaveBeenCalled();
		const refused = await call(
			handleExplain,
			post('/api/v1/explain', { report: body.report }, auth)
		);
		expect(refused.status).toBe(429);
		expect(Number(refused.headers.get('retry-after'))).toBeLessThanOrEqual(60);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
		await ledger.release(ALICE, 'explain', 'another-request');
		const ok = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
		);
		expect(ok.status).toBe(200);
		// The stored response's explanation was withheld: retried on the stored report (no
		// engine run), not charged again.
		const okBody = await read(ok);
		expect(okBody.explanation).not.toBeNull();
		expect(okBody.meta.explanationError).toBeUndefined();
		expect(okBody.meta.stored).toBeTruthy();
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
		// The lock was released after the run.
		expect(await ledger.acquire(ALICE, 'explain', 'next', 60_000)).toBe(true);
	});

	it('a run slowed past its lock is not charged when another run took the lock over: one point for one request', async () => {
		// The clock the handlers and the ledger read: the first run is slowed past `lockMs` (a slow
		// sub3, D1 or stream), and meanwhile a second run of the same request takes the lock over.
		let now = Date.now();
		const statuses: number[] = [];
		let runs = 0;
		const explain = vi.fn(async () => {
			if (runs++ === 0) {
				now += 61_000;
				statuses.push(
					(await call(handleExplain, post('/api/v1/explain', { report }, auth))).status
				);
			}
			return { explanation: EXPLANATION, usage: usage('accepted') };
		});
		const { call, auth, fake, ledger } = await paid({ explain: explain as never, now: () => now });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '50' });
		const report = await offlineReport();
		const first = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(statuses).toEqual([200]);
		expect(explain).toHaveBeenCalledTimes(2);
		// The slowed run lost its lock: refunded, answered as another one running.
		expect(first.status).toBe(429);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
		// The run that took over stored its explanation: the retry is free.
		const again = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(again.status).toBe(200);
		expect((await read(again)).charged).toMatchObject({ kind: 'free', reason: 'already_counted' });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
	});

	it('inspect + explain past the hourly limit: the report, with the explanation marked unavailable', async () => {
		const explain = vi.fn(async () => {
			throw new ExplainError('unfaithful', 'x', { usage: usage('unfaithful') });
		});
		const { call, auth, fake, ledger } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '50' });
		const report = await offlineReport();
		for (let i = 0; i < 10; i++)
			await call(handleExplain, post('/api/v1/explain', { report }, auth));
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
		);
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(body.report.kind).toBe('Classified');
		expect(body.meta.explanationError).toMatchObject({ code: 'rate_limited' });
		expect(body.meta.explanationError.retryAfter).toBeGreaterThan(3500);
		expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1 });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(49);
	});

	describe('every outcome that is not charged gives back what it reserved, exactly once', () => {
		type Case = [name: string, explain: Explain, recorded: string, status: number];
		// Hangs like a stuck provider, ignoring its signal: only the server's backstop ends it.
		const never: Explain = () => new Promise(() => {});
		const cases: Case[] = [
			[
				'upstream',
				async () => {
					throw new ExplainError('upstream', 'x', { usage: usage('upstream') });
				},
				'upstream',
				503
			],
			[
				'unfaithful',
				async () => {
					throw new ExplainError('unfaithful', 'x', { usage: usage('unfaithful') });
				},
				'unfaithful',
				502
			],
			[
				'too_large',
				async () => {
					throw new ExplainError('too_large', 'x');
				},
				'too_large',
				413
			],
			[
				'a crash in the AI layer',
				async () => {
					throw new TypeError('boom');
				},
				'unfaithful',
				502
			],
			[
				'nothing_to_add',
				async () => ({ explanation: EXPLANATION, usage: usage('nothing_to_add') }),
				'nothing_to_add',
				200
			],
			['a timeout', never, 'timeout', 503]
		];

		const rows = (db: ReturnType<typeof memoryDb>) =>
			db.raw.prepare('SELECT state, from_plan, from_pack FROM operations').all() as Record<
				string,
				unknown
			>[];

		it.each(cases)('%s via /explain', async (_name, explain, recorded, status) => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => {});
			const { call, auth, fake, ledger, db } = await paid({
				explain,
				explainDeadlineMs: 50
			});
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const report = await offlineReport();
			const response = await call(handleExplain, post('/api/v1/explain', { report }, auth));
			expect(response.status).toBe(status);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
			expect(rows(db)).toEqual([{ state: 'refunded', from_plan: 0, from_pack: 0 }]);
			expect(db.raw.prepare('SELECT outcome, charged_kind FROM ai_runs').all()).toEqual([
				{ outcome: recorded, charged_kind: 'none' }
			]);
			// Settled once: a second settlement of the same operation changes nothing.
			await ledger.sweepStale(ALICE, Date.now() + 3_600_000);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
			expect(db.raw.prepare('SELECT COUNT(*) AS n FROM locks').get()).toMatchObject({ n: 0 });
			error.mockRestore();
		});

		it.each(cases)('%s via /inspect with explain', async (_name, explain, recorded) => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => {});
			const { call, auth, fake, ledger, db } = await paid({
				explain,
				explainDeadlineMs: 50
			});
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const response = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
			);
			expect(response.status).toBe(200);
			const body = await read(response);
			// The call's one point, as without explain: the report was returned.
			expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 4 });
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
			expect(rows(db)).toEqual([{ state: 'done', from_plan: 0, from_pack: 1 }]);
			expect(db.raw.prepare('SELECT outcome, charged_kind FROM ai_runs').all()).toEqual([
				{ outcome: recorded, charged_kind: 'none' }
			]);
			await ledger.sweepStale(ALICE, Date.now() + 3_600_000);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
			expect(db.raw.prepare('SELECT COUNT(*) AS n FROM locks').get()).toMatchObject({ n: 0 });
			error.mockRestore();
		});

		it('a caller who goes away: the model calls stop, nothing is charged', async () => {
			const seen: AbortSignal[] = [];
			// Stands for the AI layer: one model call, which ends when its signal does.
			const explain: Explain = async (_v, _l, _e, fetcher) => {
				await fetcher!('https://openrouter.test/api/v1/chat/completions', {});
				throw new Error('unreachable');
			};
			const controller = new AbortController();
			const fetch = vi.fn<typeof globalThis.fetch>(
				(_input, init) =>
					new Promise((_, reject) => {
						const signal = init?.signal as AbortSignal;
						seen.push(signal);
						signal.addEventListener('abort', () => reject(signal.reason), { once: true });
					})
			);
			const { call, auth, fake, ledger, db } = await paid({ explain, fetch });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const report = await offlineReport();
			const request = new Request(post('/api/v1/explain', { report }, auth), {
				signal: controller.signal
			});
			setTimeout(() => controller.abort(), 20);
			const response = await call(handleExplain, request);
			expect(response.status).toBe(503);
			expect(seen[0]?.aborted).toBe(true);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
			expect(rows(db)).toMatchObject([{ state: 'refunded' }]);
			expect(db.raw.prepare('SELECT outcome, charged_kind FROM ai_runs').all()).toEqual([
				{ outcome: 'aborted', charged_kind: 'none' }
			]);
		});
	});

	it('every inspection slot busy: 503 busy with Retry-After, nothing charged, the key usable again', async () => {
		const inspections = new Turnstile(1);
		const hold = await inspections.enter(0);
		const { call, auth, fake, ledger } = await paid({ inspections, inspectionWaitMs: 20 });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const keyed = { ...auth, 'idempotency-key': 'busy-run-0001' };
		const busy = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign }, keyed)
		);
		expect(busy.status).toBe(503);
		expect(busy.headers.get('retry-after')).toBe('15');
		expect(await read(busy)).toMatchObject({ code: 'busy', retryAfter: 15 });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
		hold();
		const ok = await call(handleInspect, post('/api/v1/inspect', { request: personalSign }, keyed));
		expect(ok.status).toBe(200);
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
		expect(inspections.busy).toBe(0);
	});

	it('brakes unauthenticated hits per IP', async () => {
		const { call } = await paid();
		const from = (ip: string) =>
			post('/api/v1/inspect', { request: personalSign }, { 'cf-connecting-ip': ip });
		for (let i = 0; i < 30; i++)
			expect((await call(handleInspect, from('192.0.2.7'))).status).toBe(401);
		const limited = await call(handleInspect, from('192.0.2.7'));
		expect(limited.status).toBe(429);
		expect(limited.headers.get('retry-after')).toBeTruthy();
		expect((await call(handleInspect, from('192.0.2.8'))).status).toBe(401);
	});

	it('refuses locales other than en and zh (served preview locales too: they do not explain)', async () => {
		const { call, auth } = await paid();
		for (const locale of ['fr', 'tr', 'it']) {
			const response = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign, explain: true, locale }, auth)
			);
			expect(response.status, locale).toBe(400);
		}
	});

	it('one explanation makes at most one sub3 read (access), none when cached, no order sync', async () => {
		const explain = vi.fn(async () => ({ explanation: EXPLANATION, usage: usage('accepted') }));
		const fake = await fakeSub3();
		const sub3 = new Sub3(
			{ site: SITE, api: SITE, origin: ORIGIN, product: PRODUCT, environment: 'sandbox' },
			{ fetch: fake.fetch } // keys from sub3's JWKS, as in production
		);
		const { call, ledger, env } = await paid({ explain: explain as never, sub3 });
		const auth = { authorization: `Bearer ${await fake.token(ALICE)}` };
		fake.state.access[ALICE] = {
			membership: { ...fake.membership('pro', 1), cycle: null },
			lifetime: []
		};
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		const hits = () => ({ ...fake.state.hits });
		expect((await call(handleExplain, post('/api/v1/explain', { report }, auth), env)).status).toBe(
			200
		);
		expect(hits()).toEqual({ '/.well-known/jwks.json': 1, '/v1/access': 1 });
		expect((await call(handleExplain, post('/api/v1/explain', { report }, auth), env)).status).toBe(
			200
		);
		expect(hits()).toEqual({ '/.well-known/jwks.json': 1, '/v1/access': 1 });
	});

	it('/explain charges only an outcome that produced something: a 200 where nothing passed the checks is free', async () => {
		const explain = vi.fn(async () => ({
			explanation: { ...EXPLANATION, lines: [], unverified: 'verifier_rejected' },
			usage: usage('unfaithful')
		}));
		const { call, auth, fake, ledger } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const report = await offlineReport();
		const response = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(response.status).toBe(200);
		expect((await read(response)).charged).toEqual({
			kind: 'free',
			points: 0,
			reason: 'nothing_produced',
			left: 5,
			frozen: 0
		});
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
	});

	it('charges a degraded explanation (template line), and counts it apart in the report', async () => {
		const explain = vi.fn(async () => ({
			explanation: EXPLANATION,
			usage: usage('degraded', 0.001)
		}));
		const { call, auth, fake, ledger, env } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		const response = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(response.status).toBe(200);
		expect((await read(response)).charged).toMatchObject({ kind: 'pack', points: 1 });
		const admin = { ...env, ELUME_ADMINS: ALICE } as ElumeEnv;
		const get = new Request('https://elume.test/api/v1/admin/ai-usage', { headers: auth });
		expect((await read(await call(handleAiUsage, get, admin))).totals).toMatchObject({
			runs: 1,
			accepted: 0,
			degraded: 1,
			costPerAccepted: null,
			costPerCharged: 0.001
		});
	});

	it('answers only the gist with fields:"gist", at the same price', async () => {
		const { call, auth, fake, ledger } = await paid();
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const response = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, fields: 'gist' }, auth)
		);
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(Object.keys(body).sort()).toEqual([
			'accounts',
			'brief',
			'gist',
			'layers',
			'meta',
			'overview'
		]);
		expect(body.gist.items[0].kind).toEqual({ kind: 'SignMessage' });
		// The brief: closed line ids, typed slots, conditions; enums as { kind }.
		expect(body.brief.lead.id).toEqual({ kind: expect.any(String) });
		expect(Array.isArray(body.brief.lead.slots)).toBe(true);
		expect(Array.isArray(body.brief.lead.conditions)).toBe(true);
		expect(body.brief.when).toMatchObject({ kind: expect.any(String) });
		// The overview, and each layer's headline only.
		expect(body.overview.what.id).toEqual({ kind: expect.any(String) });
		expect(Object.keys(body.layers)).toEqual([
			'facts',
			'simulation',
			'declarations',
			'interpretation',
			'unknown'
		]);
		for (const layer of Object.values(body.layers) as { headline: unknown }[]) {
			expect(Object.keys(layer)).toEqual(['headline']);
		}
		expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1 });
		const bad = await call(
			handleInspect,
			post('/api/v1/inspect', { request: personalSign, fields: 'some' }, auth)
		);
		expect(bad.status).toBe(400);
	});

	it('never rounds a request’s large integers: as a string quantity it is exact; as a number, refused', async () => {
		const tx = (value: string) =>
			`{"method":"eth_sendTransaction","params":[{"from":"${ALICE}","to":"0x${'22'.repeat(20)}","value":${value}}]}`;
		const inspect = (text: string) =>
			answer(() =>
				handleInspect(
					post('/api/v1/inspect', { request: text }, {}, 'http://localhost:5198'),
					{ ELUME_BILLING: 'off' },
					{ dev: false, fetch: offline }
				)
			);
		const exact = await inspect(tx('"123456789012345678"'));
		const got = await read(exact);
		expect(exact.status, JSON.stringify(got).slice(0, 300)).toBe(200);
		const facts = got.report.value.facts as { label: string; value: string }[];
		expect(facts.find((f) => f.label === 'Value')?.value).toContain('0.123456789012345678');
		// The text is passed on byte for byte; the core refuses the bare number rather than round it.
		const bare = await inspect(tx('123456789012345678'));
		expect(bare.status).toBe(400);
		expect((await read(bare)).error).toMatch(/2\^53/);
	});

	it('refuses an object request whose integers JSON cannot keep, and says to send strings', async () => {
		const body = `{"request":{"method":"eth_sendTransaction","params":[{"from":"${ALICE}","to":"0x${'22'.repeat(20)}","value":123456789012345678}]}}`;
		const run = await answer(() =>
			handleInspect(
				post('/api/v1/inspect', body, {}, 'http://localhost:5198'),
				{ ELUME_BILLING: 'off' },
				{ dev: false, fetch: offline }
			)
		);
		expect(run.status).toBe(400);
		expect((await read(run)).error).toMatch(/2\^53.*as strings/);
	});

	it('fields:"gist" is gated and charged exactly like the full answer', async () => {
		const { call, auth, fake, ledger } = await paid();
		const gist = { request: personalSign, fields: 'gist' };
		expect((await call(handleInspect, post('/api/v1/inspect', gist))).status).toBe(401);
		const unpaid = await call(handleInspect, post('/api/v1/inspect', gist, auth));
		expect(unpaid.status).toBe(402);
		expect((await read(unpaid)).purchase.length).toBe(1);
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const key = { ...auth, 'idempotency-key': 'gist-run-0001' };
		expect((await call(handleInspect, post('/api/v1/inspect', gist, key))).status).toBe(200);
		// The same call again: the stored response (it was a 409 before responses were stored).
		const again = await call(handleInspect, post('/api/v1/inspect', gist, key));
		expect(again.status).toBe(200);
		expect((await read(again)).meta.stored).toBeTruthy();
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
	});

	it('fields:"gist" with explain takes the same explain lock and limits', async () => {
		const explain = vi.fn(async () => ({ explanation: EXPLANATION, usage: usage('accepted') }));
		const { call, auth, fake, ledger } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		await ledger.acquire(ALICE, 'explain', 'other', 60_000);
		const body = { request: personalSign, fields: 'gist', explain: true };
		const busy = await call(handleInspect, post('/api/v1/inspect', body, auth));
		expect(busy.status).toBe(200);
		const gist = await read(busy);
		expect(gist.explanation).toBeNull();
		expect(gist.meta.explanationError).toMatchObject({ code: 'rate_limited' });
		expect(explain).not.toHaveBeenCalled();
		await ledger.release(ALICE, 'explain', 'other');
		const ok = await call(handleInspect, post('/api/v1/inspect', body, auth));
		expect(ok.status).toBe(200);
		const full = await read(ok);
		expect(Object.keys(full).sort()).toEqual([
			'accounts',
			'brief',
			'explanation',
			'gist',
			'layers',
			'meta',
			'overview'
		]);
		// 1 point for the call whose explanation was withheld; asking again (the same request,
		// to get the explanation) is already counted.
		expect(full.meta.charged).toMatchObject({ reason: 'already_counted' });
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(4);
	});

	describe('nothing_to_add', () => {
		const empty = { ...EXPLANATION, lines: [] } as unknown as Explanation;
		const explainNothing = () =>
			vi.fn(async () => ({ explanation: empty, usage: usage('nothing_to_add' as never, 0.0007) }));
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};

		it('/explain: 200 with no lines, not charged, recorded with its cost, counted apart', async () => {
			const { call, auth, fake, ledger, env, db } = await paid({
				explain: explainNothing() as never
			});
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const response = await call(handleExplain, post('/api/v1/explain', { report }, auth));
			expect(response.status).toBe(200);
			const body = await read(response);
			expect(body.explanation.lines).toEqual([]);
			expect(body.charged).toEqual({
				kind: 'free',
				points: 0,
				reason: 'nothing_to_add',
				left: 5,
				frozen: 0
			});
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
			expect(
				db.raw.prepare('SELECT outcome, cost_usd, charged_kind FROM ai_runs').get()
			).toMatchObject({
				outcome: 'nothing_to_add',
				cost_usd: 0.0007,
				charged_kind: 'none'
			});
			const admin = { ...env, ELUME_ADMINS: ALICE } as ElumeEnv;
			const get = new Request('https://elume.test/api/v1/admin/ai-usage', { headers: auth });
			expect((await read(await call(handleAiUsage, get, admin))).totals).toMatchObject({
				runs: 1,
				nothingToAdd: 1,
				accepted: 0,
				other: 0,
				costUsd: 0.0007
			});
		});

		it('inspect with explain: only the inspection is charged', async () => {
			const { call, auth, fake, ledger } = await paid({ explain: explainNothing() as never });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			const response = await call(
				handleInspect,
				post('/api/v1/inspect', { request: personalSign, explain: true }, auth)
			);
			const body = await read(response);
			expect(response.status).toBe(200);
			expect(body.explanation.lines).toEqual([]);
			expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1, left: 4 });
		});

		it('is not a failure for the hourly failure limit, but has its own cap (30/h)', async () => {
			const explain = explainNothing();
			const { call, auth, fake, ledger } = await paid({ explain: explain as never });
			await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
			for (let i = 0; i < 30; i++) {
				expect((await call(handleExplain, post('/api/v1/explain', { report }, auth))).status).toBe(
					200
				);
			}
			const capped = await call(handleExplain, post('/api/v1/explain', { report }, auth));
			expect(capped.status).toBe(429);
			expect(capped.headers.get('retry-after')).toBeTruthy();
			expect(explain).toHaveBeenCalledTimes(30);
			expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
		});
	});

	it('records reader calls and the layer’s source fetches per run, passes the D1 reading store, and reports the reader apart', async () => {
		const { D1ReadingStore } = await import('./reading-store.ts');
		const seen: unknown[] = [];
		const explain = vi.fn(
			async (
				_view: unknown,
				_locale: string,
				_env: unknown,
				_fetcher?: typeof fetch,
				options?: { store?: unknown }
			) => {
				seen.push(options?.store);
				const base = usage('accepted', 0.001);
				const reader = {
					...base.calls[0],
					step: 'reader' as const,
					model: 'anthropic/claude-sonnet-5.5',
					costUsd: 0.004
				};
				return {
					explanation: EXPLANATION,
					usage: { ...base, calls: [...base.calls, reader], costUsd: 0.005, sourceFetches: 2 }
				};
			}
		);
		const { call, auth, fake, ledger, env, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		expect((await call(handleExplain, post('/api/v1/explain', { report }, auth))).status).toBe(200);
		expect(seen[0]).toBeInstanceOf(D1ReadingStore);
		// From the layer's own count (cache hits not counted), not from the fetcher.
		expect(db.raw.prepare('SELECT source_fetches FROM ai_runs').get()).toMatchObject({
			source_fetches: 2
		});
		expect(
			db.raw.prepare("SELECT model, cost_usd FROM ai_calls WHERE step = 'reader'").get()
		).toMatchObject({
			model: 'anthropic/claude-sonnet-5.5',
			cost_usd: 0.004
		});
		const admin = { ...env, ELUME_ADMINS: ALICE } as ElumeEnv;
		const get = new Request('https://elume.test/api/v1/admin/ai-usage', { headers: auth });
		const out = await read(await call(handleAiUsage, get, admin));
		expect(out.totals).toMatchObject({ sourceFetches: 2, costUsd: 0.005 });
		expect(out.steps.find((s: { step: string }) => s.step === 'reader')).toMatchObject({
			calls: 1,
			costUsd: 0.004
		});
		expect(out.steps.find((s: { step: string }) => s.step === 'writer')).toMatchObject({
			calls: 1
		});
	});

	it('a skipped explanation (no model asked) is nothing_to_add: free, recorded with no calls', async () => {
		const skippedUsage = {
			...usage('nothing_to_add' as never, null),
			calls: [],
			costUsd: null,
			unpricedCalls: 0,
			promptTokens: 0,
			completionTokens: 0,
			reasoningTokens: 0,
			turns: 0
		};
		const explain = vi.fn(async () => ({
			explanation: { ...EXPLANATION, lines: [], skipped: 'the overview already says all there is' },
			usage: skippedUsage
		}));
		const { call, auth, fake, ledger, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '5' });
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		const response = await call(handleExplain, post('/api/v1/explain', { report }, auth));
		expect(response.status).toBe(200);
		const body = await read(response);
		expect(body.explanation).toMatchObject({ lines: [], skipped: expect.any(String) });
		expect(body.charged).toEqual({
			kind: 'free',
			points: 0,
			reason: 'nothing_to_add',
			left: 5,
			frozen: 0
		});
		expect((await ledger.balances(ALICE, null, 0, true)).pack).toBe(5);
		expect(
			db.raw.prepare('SELECT outcome, cost_usd, charged_kind FROM ai_runs').get()
		).toMatchObject({
			outcome: 'nothing_to_add',
			cost_usd: null,
			charged_kind: 'none'
		});
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_calls').get()).toMatchObject({ n: 0 });
	});

	it('/api/v1/config carries dollar prices from the product, or none when sub3 does not answer in time', async () => {
		const { sub3, env } = await paid();
		const req = new Request('https://elume.test/api/v1/config');
		const priced = await configWithPrices(req, env, { dev: false, sub3 });
		// The fake product sells 100 points for $1.00 ($0.01 a point) and Pro at $9.00 for 300.
		expect(priced.prices).toEqual({
			unit: 'point',
			perRequest: 1,
			planPoints: 300,
			sameRequestHours: 24,
			usd: { pack: '0.01', plan: '0.03' },
			pack: { item: 'credits', price: '1.00', points: '100' },
			subscription: { item: 'pro', price: '9.00', period: 'month', points: 300 }
		});
		const hanging = { items: () => new Promise(() => {}) } as unknown as typeof sub3;
		const started = Date.now();
		const unpriced = await configWithPrices(req, env, {
			dev: false,
			sub3: hanging,
			pricesWaitMs: 50
		});
		expect(Date.now() - started).toBeLessThan(1000);
		expect(unpriced.prices).toMatchObject({ usd: null, pack: null, subscription: null });
		expect(configOf(req, {}, { dev: false }).prices).toMatchObject({ usd: null });
	});

	it('answers a token for another audience with the same precise 401 on /account and /explain, logged once each', async () => {
		const { call, fake } = await paid();
		const preview = 'http://localhost:4193';
		const token = await fake.token(ALICE, { audience: preview });
		const headers = { authorization: `Bearer ${token}` };
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const account = await call(
			handleAccount,
			new Request(`${preview}/api/v1/account`, { headers })
		);
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		const explain = await call(
			handleExplain,
			post('/api/v1/explain', { report }, headers, preview)
		);
		expect(account.status).toBe(401);
		expect(explain.status).toBe(401);
		const a = await read(account);
		expect(await read(explain)).toEqual(a);
		expect(a).toMatchObject({
			code: 'sign_in',
			expectedAudience: ORIGIN,
			tokenAudience: preview,
			error: expect.stringContaining(`This deployment expects audience ${ORIGIN}`)
		});
		const lines = warn.mock.calls
			.map(([line]) => String(line))
			.filter((l) => l.includes('session rejected'));
		expect(lines).toHaveLength(2);
		expect(lines[0]).toContain(
			`token audience ${preview} is not this deployment's APP_ORIGIN ${ORIGIN}`
		);
		warn.mockRestore();
	});

	it('trusts only its own report for the claims cache, charges a hit as normal, never shows it, and counts hits apart', async () => {
		const trusted: unknown[] = [];
		const leaked: unknown[] = [];
		const claimsStores: boolean[] = [];
		let hit = false;
		const explain = vi.fn(
			async (
				_v: unknown,
				_l: string,
				_e: unknown,
				_f?: unknown,
				options?: {
					trusted?: boolean;
					store?: { get(k: string): Promise<unknown>; put(k: string, v: unknown): Promise<void> };
					claimsStore?: unknown;
				}
			) => {
				trusted.push(options?.trusted);
				const key = `claims:claims-v9-whose-assets:0x${'cd'.repeat(32)}`;
				if (!options?.trusted) {
					// Even if the AI layer used the shared store for a posted report, the
					// server's store neither serves nor keeps its claims.
					leaked.push(await options!.store!.get(key));
					await options!.store!.put(`claims:claims-v9-whose-assets:0x${'ef'.repeat(32)}`, {});
					claimsStores.push(Boolean(options?.claimsStore));
				}
				hit = options?.trusted === true && (await options.store!.get(key)) !== undefined;
				if (options?.trusted && !hit) await options.store!.put(key, { cached: true });
				const u = hit
					? { ...usage('accepted', 0), calls: [], costUsd: 0 }
					: usage('accepted', 0.002);
				return {
					explanation: EXPLANATION,
					usage: { ...u, cache: { claims: hit, rendering: null } }
				};
			}
		);
		const { call, auth, fake, ledger, env, db } = await paid({ explain: explain as never });
		await ledger.creditReceipt({ ...fake.order(ALICE), credits: '20' });
		for (let i = 0; i < 2; i++) {
			// The second is `fresh`: a plain repeat is now the stored response (no model asked),
			// so a new run is what reaches the claims cache, and it is charged like the first.
			const r = await call(
				handleInspect,
				post(
					'/api/v1/inspect',
					{ request: personalSign, explain: true, ...(i === 1 && { fresh: true }) },
					auth
				)
			);
			const body = await read(r);
			// A hit is no cheaper than a miss: both runs are charged.
			expect(body.meta.charged).toMatchObject({ kind: 'pack', points: 1 });
			expect(body.meta).not.toHaveProperty('explanationCache');
			expect(JSON.stringify(body)).not.toMatch(/"cache"/);
		}
		expect(hit).toBe(true);
		// A posted report is not the server's own: never trusted.
		const report = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'x',
				scope: 'x',
				facts: [],
				risks: [],
				effects: [],
				inferences: [],
				contracts: [],
				readable: []
			}
		};
		const posted = await read(await call(handleExplain, post('/api/v1/explain', { report }, auth)));
		expect(posted).not.toHaveProperty('cache');
		expect(trusted).toEqual([true, true, undefined]);
		expect(leaked).toEqual([undefined]);
		// A store of this request alone for the posted report's claims.
		expect(claimsStores).toEqual([true]);
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_cache').get()).toMatchObject({ n: 1 });
		expect(db.raw.prepare('SELECT cache_claims FROM ai_runs ORDER BY created_at').all()).toEqual([
			{ cache_claims: 0 },
			{ cache_claims: 1 },
			{ cache_claims: 0 }
		]);
		const admin = { ...env, ELUME_ADMINS: ALICE } as ElumeEnv;
		const get = new Request('https://elume.test/api/v1/admin/ai-usage', { headers: auth });
		expect((await read(await call(handleAiUsage, get, admin))).totals).toMatchObject({
			runs: 3,
			claimsHits: 1,
			claimsWritten: 2
		});
	});
});
