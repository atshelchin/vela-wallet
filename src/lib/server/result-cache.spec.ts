// One account's stored outcome of one request, kept for the 24-hour window, and the invariant it
// serves: every model run is paid by a point except bounded cases (a repeat answered from the
// store with zero model calls, the other language of a counted request once, at most
// NOTHING_ATTEMPTS runs that made nothing). Re-explain (`fresh`) is a new, charged run.
// Migration 0009 applies on a fresh and on an existing database.
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import type { AiUsage, Explanation } from '#lib/explain/types.ts';
import { AiUsageLog } from './ai-usage.ts';
import { answer } from './api.ts';
import { handleExplain, handleInspect, type HandlerDeps } from './handlers.ts';
import { ServerInspection } from './engine.ts';
import { Ledger } from './ledger.ts';
import { SAME_REQUEST_MS } from './pricing.ts';
import { ResultCache } from './result-cache.ts';
import { plainParagraph } from './ai/plain.ts';
import { Sub3, type ElumeEnv } from './sub3.ts';
import { ORIGIN, PRODUCT, SITE, fakeSub3, memoryDb } from './test-helpers.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const ALICE = `0x${'aa'.repeat(20)}`;
const BOB = `0x${'bb'.repeat(20)}`;
const KEY = { user: ALICE, requestKey: 'rk-1', locale: 'zh', version: 'v1' };
const VALUE = { locale: 'zh', lines: [], plain: { text: '你把 1 ETH 转给 0x1111…1111。' } };

describe('ResultCache', () => {
	it('serves the same account, request, locale and rules only', async () => {
		const db = memoryDb();
		const cache = new ResultCache(db);
		await cache.put(KEY, VALUE);
		expect(await cache.get(KEY)).toEqual(VALUE);
		// Another account never reads it: a posted report can only affect its own account.
		expect(await cache.get({ ...KEY, user: BOB })).toBeUndefined();
		expect(await cache.get({ ...KEY, locale: 'en' })).toBeUndefined();
		expect(await cache.get({ ...KEY, version: 'v2' })).toBeUndefined();
		expect(await cache.get({ ...KEY, requestKey: 'rk-2' })).toBeUndefined();
		// No request key: nothing pins the request down, nothing is cached.
		await cache.put({ ...KEY, requestKey: null }, VALUE);
		expect(await cache.get({ ...KEY, requestKey: null })).toBeUndefined();
	});

	it('keeps a row for the 24-hour window, no longer', async () => {
		let now = 1_800_000_000_000;
		const cache = new ResultCache(memoryDb(), { now: () => now });
		await cache.put(KEY, VALUE);
		now += SAME_REQUEST_MS - 1;
		expect(await cache.get(KEY)).toEqual(VALUE);
		now += 2;
		expect(await cache.get(KEY)).toBeUndefined();
	});

	it('is bounded: expired and the oldest rows are swept; oversized values are refused', async () => {
		let now = 1_800_000_000_000;
		const db = memoryDb();
		const cache = new ResultCache(db, { now: () => now++, random: () => 0, maxRows: 3 });
		for (let i = 0; i < 5; i++) await cache.put({ ...KEY, requestKey: `rk-${i}` }, VALUE);
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_results').get()).toMatchObject({ n: 3 });
		expect(await cache.get({ ...KEY, requestKey: 'rk-0' })).toBeUndefined();
		// Incompressible: beyond the cap even gzip-compressed (a compressible value is packed).
		const noise = Array.from({ length: 400_000 }, () => Math.random().toString(36)[2]).join('');
		await cache.put({ ...KEY, requestKey: 'big' }, { text: noise });
		await cache.put({ ...KEY, requestKey: 'packed' }, { text: 'x'.repeat(300_000) });
		expect(await cache.get({ ...KEY, requestKey: 'packed' })).toEqual({
			text: 'x'.repeat(300_000)
		});
		expect(await cache.get({ ...KEY, requestKey: 'big' })).toBeUndefined();
	});

	it('treats a D1 failure as not cached', async () => {
		const broken = {
			prepare: () => {
				throw new Error('D1 down');
			},
			batch: async () => {
				throw new Error('D1 down');
			}
		} as never;
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const cache = new ResultCache(broken);
		await cache.put(KEY, VALUE);
		expect(await cache.get(KEY)).toBeUndefined();
		warn.mockRestore();
	});
});

describe('migration 0009 (ai_results)', () => {
	const MIGRATIONS = new URL('../../../migrations/', import.meta.url);
	const files = readdirSync(MIGRATIONS)
		.filter((f) => f.endsWith('.sql'))
		.sort();
	const sql = (f: string) => readFileSync(new URL(f, MIGRATIONS), 'utf8');
	it('applies on a fresh database and on one migrated to 0008 with rows in it', () => {
		const fresh = new DatabaseSync(':memory:');
		for (const f of files) fresh.exec(sql(f));
		expect(
			fresh.prepare("SELECT name FROM sqlite_master WHERE name = 'ai_results'").get()
		).toBeTruthy();
		const existing = new DatabaseSync(':memory:');
		for (const f of files.filter((f) => f < '0009')) existing.exec(sql(f));
		existing
			.prepare(
				"INSERT INTO ai_cache (key, kind, value, created_at, expires_at) VALUES ('k', 'claims', '{}', 1, 2)"
			)
			.run();
		existing.exec(sql('0009_ai_results.sql'));
		expect(existing.prepare('SELECT COUNT(*) AS n FROM ai_cache').get()).toMatchObject({ n: 1 });
		expect(existing.prepare('SELECT COUNT(*) AS n FROM ai_results').get()).toMatchObject({ n: 0 });
	});
});

// ---------------------------------------------------------------------------
// Through /api/v1/explain, with a counting fake provider: the invariant, step by step.
// ---------------------------------------------------------------------------

const read = (response: Response): Promise<Record<string, unknown>> =>
	response.json() as Promise<Record<string, unknown>>;
const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
	new Request(`https://elume.test${path}`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body: JSON.stringify(body)
	});
const offline = vi.fn<typeof fetch>(() => Promise.reject(new Error('no network in tests')));
const personalSign = { method: 'personal_sign', params: ['0x48656c6c6f2c20656c756d6521', ALICE] };
const usageOf = (outcome: AiUsage['outcome']): AiUsage => ({
	calls: [],
	turns: 1,
	promptTokens: 1,
	completionTokens: 1,
	reasoningTokens: 0,
	cachedTokens: 0,
	costUsd: 0.001,
	unpricedCalls: 0,
	ms: 1,
	outcome
});
/** Model calls one run of the fake provider makes (N in the invariant). */
const CALLS_PER_RUN = 3;

async function setup({ points = 5 } = {}) {
	const fake = await fakeSub3();
	const db = memoryDb();
	const sub3 = new Sub3(
		{ site: SITE, api: SITE, origin: ORIGIN, product: PRODUCT, environment: 'sandbox' },
		{ fetch: fake.fetch, keys: fake.keys }
	);
	const ledger = new Ledger(db, `${SITE} ${PRODUCT}`, () => Date.now());
	const env: ElumeEnv = {
		SUB3_SITE: SITE,
		SUB3_PRODUCT: PRODUCT,
		APP_ORIGIN: ORIGIN,
		DB: db,
		openrouter_key: 'k'
	};
	// The provider: counts its model calls; `produce` says whether a run makes a sentence.
	const provider = { calls: 0, runs: 0, produce: true, progressive: false };
	const explain = vi.fn<NonNullable<HandlerDeps['explain']>>(async (_report, locale, ...more) => {
		provider.runs++;
		provider.calls += CALLS_PER_RUN;
		const n = provider.runs;
		const onFirst = (more[2] as { onFirst?: (p: unknown) => Promise<void> } | undefined)?.onFirst;
		if (provider.progressive && onFirst) {
			await onFirst({ text: `first ${locale} #${n}.`, facts: [], relations: [], gloss: null });
			return {
				explanation: {
					locale,
					lines: [],
					plain: { text: `first ${locale} #${n}. second.`, first: `first ${locale} #${n}.` }
				} as unknown as Explanation,
				usage: usageOf('accepted')
			};
		}
		return provider.produce
			? {
					explanation: {
						locale,
						lines: [],
						plain: { text: `sentence ${locale} #${n}` }
					} as unknown as Explanation,
					usage: usageOf('accepted')
				}
			: {
					explanation: { locale, lines: [] } as unknown as Explanation,
					usage: usageOf('nothing_to_add')
				};
	});
	const deps: HandlerDeps = {
		dev: false,
		sub3,
		ledger,
		fetch: offline,
		aiLog: new AiUsageLog(db),
		explain
	};
	for (const who of [ALICE, BOB]) {
		fake.state.access[who] = {
			membership: { ...fake.membership('pro', 1), cycle: null },
			lifetime: []
		};
		if (points > 0) await ledger.creditReceipt({ ...fake.order(who), credits: String(points) });
	}
	const auth = async (who: string) => ({ authorization: `Bearer ${await fake.token(who)}` });
	const report = (
		await read(
			await answer(() =>
				handleInspect(
					new Request('http://localhost:5198/api/v1/inspect', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ request: personalSign })
					}),
					{ ELUME_BILLING: 'off' },
					{ dev: false, fetch: offline }
				)
			)
		)
	).report;
	const respond = async (
		who: string,
		body: Record<string, unknown>,
		headers: Record<string, string> = {}
	) =>
		answer(async () =>
			handleExplain(
				post('/api/v1/explain', { report, ...body }, { ...(await auth(who)), ...headers }),
				env,
				deps
			)
		);
	const ask = async (who: string, body: Record<string, unknown>) => read(await respond(who, body));
	const left = async (who: string) => (await ledger.balances(who, null, 0, true)).left;
	return { provider, ask, respond, db, ledger, left, fake, env, deps, auth };
}

const textOf = (r: Record<string, unknown>) =>
	(r.explanation as { plain?: { text: string } }).plain?.text;

describe('the invariant on /api/v1/explain: every model run is paid, except bounded cases', () => {
	it('first, repeats, other language, re-explain, nothing produced, another account', async () => {
		const { provider, ask, left, db } = await setup();
		// 1. First run: N model calls, 1 point.
		const first = await ask(ALICE, { locale: 'zh' });
		expect(provider.calls).toBe(CALLS_PER_RUN);
		expect(first.charged).toMatchObject({ points: 1 });
		expect(await left(ALICE)).toBe(4);
		// 2. The same request again ×20: zero model calls, no point, the stored sentence.
		for (let i = 0; i < 20; i++) {
			const again = await ask(ALICE, { locale: 'zh' });
			expect(again).toMatchObject({
				cached: true,
				charged: { points: 0, reason: 'already_counted' }
			});
			expect(typeof again.madeAt).toBe('number');
			expect(textOf(again)).toBe(textOf(first));
		}
		expect(provider.calls).toBe(CALLS_PER_RUN);
		expect(await left(ALICE)).toBe(4);
		// 3. The other language of the counted request: one run, free, then stored.
		const en = await ask(ALICE, { locale: 'en' });
		expect(provider.calls).toBe(2 * CALLS_PER_RUN);
		expect(en.charged).toMatchObject({ points: 0, reason: 'already_counted' });
		expect(textOf(en)).toBe('sentence en #2');
		for (let i = 0; i < 20; i++)
			expect(await ask(ALICE, { locale: 'en' })).toMatchObject({ cached: true });
		expect(provider.calls).toBe(2 * CALLS_PER_RUN);
		expect(await left(ALICE)).toBe(4);
		// 4. Re-explain: a new run, charged 1 point, and it replaces the stored one.
		const fresh = await ask(ALICE, { locale: 'zh', fresh: true });
		expect(provider.calls).toBe(3 * CALLS_PER_RUN);
		expect(fresh.charged).toMatchObject({ points: 1 });
		expect(await left(ALICE)).toBe(3);
		expect(textOf(await ask(ALICE, { locale: 'zh' }))).toBe('sentence zh #3');
		expect(provider.calls).toBe(3 * CALLS_PER_RUN);
		// 5. Nothing produced ×5 (another request: the same report at block 123): not charged,
		// the model asked at most twice; then the stored outcome, said as exhausted.
		provider.produce = false;
		const before = provider.calls;
		const nothing: Record<string, unknown>[] = [];
		for (let i = 0; i < 5; i++) nothing.push(await ask(ALICE, { locale: 'zh', at: 123 }));
		expect(provider.calls - before).toBeLessThanOrEqual(2 * CALLS_PER_RUN);
		expect(provider.calls - before).toBe(2 * CALLS_PER_RUN);
		for (const r of nothing) expect(r.charged).toMatchObject({ points: 0 });
		expect(nothing[0].exhausted).toBeUndefined();
		expect(nothing[1].exhausted).toBe(true);
		expect(nothing[4]).toMatchObject({ exhausted: true, cached: true });
		// A re-explain does not lift that bound.
		await ask(ALICE, { locale: 'zh', at: 123, fresh: true });
		expect(provider.calls - before).toBe(2 * CALLS_PER_RUN);
		expect(await left(ALICE)).toBe(3);
		// 6. Another account, the same posted report: charged, its own run, its own store.
		provider.produce = true;
		const bob = await ask(BOB, { locale: 'zh' });
		expect(bob.cached).toBeUndefined();
		expect(bob.charged).toMatchObject({ points: 1 });
		expect(textOf(bob)).not.toBe(textOf(fresh));
		expect(await left(BOB)).toBe(4);
		expect(textOf(await ask(BOB, { locale: 'zh' }))).toBe(textOf(bob));
		expect(textOf(await ask(ALICE, { locale: 'zh' }))).toBe('sentence zh #3');
		// Every model run is in ai_runs; a stored answer adds none (the hourly limits count runs).
		expect(db.raw.prepare('SELECT COUNT(*) AS n FROM ai_runs').get()).toMatchObject({
			n: provider.runs
		});
	});

	it('never serves one account another account’s stored result', async () => {
		const { provider, ask } = await setup();
		const alice = await ask(ALICE, { locale: 'zh' });
		const bob = await ask(BOB, { locale: 'zh' });
		expect(provider.runs).toBe(2);
		expect(bob.cached).toBeUndefined();
		expect(textOf(bob)).not.toBe(textOf(alice));
	});

	it('an account at 0 points still gets its stored result; a new run or re-explain is refused', async () => {
		const { provider, ask, respond, left } = await setup({ points: 1 });
		await ask(ALICE, { locale: 'zh' });
		expect(await left(ALICE)).toBe(0);
		const again = await ask(ALICE, { locale: 'zh' });
		expect(again).toMatchObject({ cached: true });
		expect(provider.runs).toBe(1);
		const fresh = await respond(ALICE, { locale: 'zh', fresh: true });
		expect(fresh.status).toBe(402);
		expect(provider.runs).toBe(1);
	});
});

describe('a repeated POST /api/v1/inspect: the stored response, no engine run', () => {
	it('repeats are stored (no engine run, no model, no point); fresh runs again for a point', async () => {
		const { provider, left, env, deps, auth } = await setup();
		const runs = vi.spyOn(ServerInspection.prototype, 'run');
		const inspect = async (who: string, body: Record<string, unknown>) =>
			read(
				await answer(async () =>
					handleInspect(
						post(
							'/api/v1/inspect',
							{ request: personalSign, explain: true, locale: 'zh', ...body },
							await auth(who)
						),
						env,
						deps
					)
				)
			);
		const first = await inspect(ALICE, {});
		expect(runs).toHaveBeenCalledTimes(1);
		expect(provider.runs).toBe(1);
		expect((first.meta as Record<string, unknown>).charged).toMatchObject({ points: 1 });
		expect((first.meta as Record<string, unknown>).stored).toBeUndefined();
		for (let i = 0; i < 5; i++) {
			const again = await inspect(ALICE, {});
			const meta = again.meta as Record<string, unknown>;
			expect(meta.stored).toMatchObject({ madeAt: expect.any(Number) });
			expect(meta.charged).toMatchObject({ points: 0, reason: 'already_counted' });
			expect(again.report).toEqual(first.report);
			expect(again.explanation).toEqual(first.explanation);
		}
		expect(runs).toHaveBeenCalledTimes(1);
		expect(provider.runs).toBe(1);
		expect(await left(ALICE)).toBe(4);
		// Another account: its own run and point.
		await inspect(BOB, {});
		expect(runs).toHaveBeenCalledTimes(2);
		expect(await left(BOB)).toBe(4);
		// fresh: the engine and the models again, 1 point, and it replaces the stored response.
		const fresh = await inspect(ALICE, { fresh: true });
		expect(runs).toHaveBeenCalledTimes(3);
		expect(provider.runs).toBe(3);
		expect((fresh.meta as Record<string, unknown>).charged).toMatchObject({ points: 1 });
		expect(await left(ALICE)).toBe(3);
		const after = await inspect(ALICE, {});
		expect(after.explanation).toEqual(fresh.explanation);
		expect(runs).toHaveBeenCalledTimes(3);
		runs.mockRestore();
	});
});

describe('progressive (NDJSON): the first sentence as soon as it passed, then the whole', () => {
	it('sends the first sentence and takes its one point then; the whole follows, charged once', async () => {
		const { provider, respond, left, ask } = await setup();
		provider.progressive = true;
		const response = await respond(ALICE, { locale: 'zh' }, { accept: 'application/x-ndjson' });
		expect(response.headers.get('content-type')).toMatch(/application\/x-ndjson/);
		const events = (await response.text())
			.trim()
			.split('\n')
			.map((l) => JSON.parse(l) as Record<string, unknown>);
		expect(events.map((e) => e.event)).toEqual(['first', 'done']);
		expect(textOf(events[0])).toBe('first zh #1.');
		expect(events[0].charged).toMatchObject({ points: 1 });
		// The whole starts with the first, never rewritten.
		expect(textOf(events[1])).toBe('first zh #1. second.');
		expect(events[1].charged).toMatchObject({ points: 1 });
		expect(await left(ALICE)).toBe(4);
		// Stored whole: a repeat (not streamed) has both sentences together, at once.
		expect(textOf(await ask(ALICE, { locale: 'zh' }))).toBe('first zh #1. second.');
		expect(provider.runs).toBe(1);
	});
});

describe('a sentence that fails the language gate is never stored or charged', () => {
	it('en with a Chinese clause: the real checks drop it; no point, nothing stored as explained', async () => {
		const { ask, left, deps, db } = await setup();
		const mixed = 'You sign a message. 按源码，它会转走你的代币。';
		// The AI layer as index.ts runs it: the real writer checks, a provider that writes `mixed`.
		deps.explain = vi.fn<NonNullable<HandlerDeps['explain']>>(async (report, locale) => {
			const provider = {
				name: 'mixed',
				async chat(r: { schema?: { name: string } }) {
					const content =
						r.schema?.name === 'plain'
							? JSON.stringify({ text: mixed, facts: [], relations: [], gloss: null })
							: JSON.stringify({
									claims: [{ claim: 'x', supported: true, by: 'P1' }],
									unsupported: [],
									verdict: '',
									glossInvented: false,
									contradicts: false,
									padded: '',
									reason: ''
								});
					return {
						message: { content },
						finish: 'stop',
						meter: {
							model: 'm',
							provider: 'p',
							generationId: null,
							promptTokens: 1,
							completionTokens: 1,
							reasoningTokens: 0,
							cachedTokens: 0,
							costUsd: 0,
							ms: 1,
							ok: true,
							error: null
						}
					};
				}
			} as never;
			const made = await plainParagraph(report, locale as 'en', provider, {
				writerModel: 'w',
				verifierModel: 'v'
			});
			return made.plain
				? {
						explanation: { locale, lines: [], plain: made.plain } as unknown as Explanation,
						usage: usageOf('accepted')
					}
				: {
						explanation: { locale, lines: [] } as unknown as Explanation,
						usage: usageOf('nothing_to_add')
					};
		});
		const r = await ask(ALICE, { locale: 'en' });
		expect(textOf(r)).toBeUndefined();
		expect(r.charged).toMatchObject({ points: 0 });
		expect(await left(ALICE)).toBe(5);
		const rows = db.raw.prepare('SELECT value FROM ai_results').all() as { value: string }[];
		expect(rows.some((x) => /"explained"/.test(x.value) || x.value.includes('按源码'))).toBe(false);
	});
});
