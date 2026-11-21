/**
 * The /api/v1 endpoints, independent of SvelteKit so they can be tested with
 * a plain `Request`: the +server.ts files only pass the platform env in.
 */
import { evidenceOf } from '#lib/explain/evidence.ts';
import type { ReportJson as ExplainReport } from '#lib/explain/types.ts';
import { ExplainError, aiModels, explain as explainReport } from '#lib/server/ai/index.ts';
import type { Explanation } from '#lib/explain/types.ts';
import type { SourceStore } from '#lib/server/ai/index.ts';
import { ISOLATE_STORE, MemoryStore } from '#lib/server/ai/source/store.ts';
import { D1ClaimsStore, WithoutClaims } from './claims-store.ts';
import { D1ReadingStore } from './reading-store.ts';
import { AiUsageLog, recentAttempts, reportRange, usageReport, type AiRoute } from './ai-usage.ts';
import { KIB, bearer, idempotencyKey, json, readJsonObject, sha256Hex } from './api.ts';
import { callerOf, reserve, type Caller, type Charged, type Ticket } from './billing.ts';
import {
	DEFAULT_DEADLINE_MS,
	ENGINE,
	EngineBusy,
	ServerInspection,
	type EngineDeps,
	type Turnstile
} from './engine.ts';
import { parseExplain, parseInspect } from './inputs.ts';
import {
	AI_LIMITS,
	ANONYMOUS_PER_MINUTE,
	EXPLAIN_DEADLINE_MS,
	PRICES,
	type Meter
} from './pricing.ts';
import { HOSTS } from '#lib/hosts.ts';
import { NO_PRICES, usdPrices } from './prices.ts';
import { Problem } from './problem.ts';
import { billingOf, entitlements, sub3For, type ElumeEnv, type Sub3 } from './sub3.ts';
import type { Ledger, SqlDb } from './ledger.ts';
import type { Fetch } from './transport.ts';

export const INSPECT_MAX_BODY = 256 * KIB;
export const EXPLAIN_MAX_BODY = 1024 * KIB;

type Explain = typeof explainReport;

export interface HandlerDeps {
	/** vite dev: `ELUME_BILLING=off` is honoured. */
	dev: boolean;
	fetch?: Fetch;
	now?: () => number;
	sub3?: Sub3;
	ledger?: Ledger;
	explain?: Explain;
	/** Where verified source readings are kept; default: D1 (`DB`), else the AI layer's isolate memory. */
	readingStore?: SourceStore;
	/** Where AI costs are recorded; default: D1 (`DB`), or memory when it cannot be written. */
	aiLog?: AiUsageLog;
	deadlineMs?: number;
	/** The explanation's backstop (default EXPLAIN_DEADLINE_MS); tests shorten it. */
	explainDeadlineMs?: number;
	subrequestBudget?: number;
	/** The isolate's inspection slots (tests pass their own). */
	inspections?: Turnstile;
	inspectionWaitMs?: number;
	/** /api/v1/config: how long to wait for sub3's product (default PRICES_WAIT_MS). */
	pricesWaitMs?: number;
	/** Workers' `waitUntil`: settlement survives a cancelled request. */
	waitUntil?: (promise: Promise<unknown>) => void;
}

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

const anonymous = new Map<string, { start: number; count: number }>();

/** Forgets the per-IP brake's counters (tests: state of this module is shared by a spec file). */
export function resetAnonymousLimits(): void {
	anonymous.clear();
}

const tooMany = (message: string, retryAfterMs: number) => {
	const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
	return new Problem(
		429,
		'rate_limited',
		message,
		{ retryAfter: seconds },
		{
			'retry-after': String(seconds)
		}
	);
};

/**
 * `callerOf`, behind a per-IP brake on unauthenticated hits (no token or a
 * refused one). The counter lives in this isolate only: it slows token
 * guessing and anonymous load, it is not a global quota.
 */
async function authenticate(request: Request, env: ElumeEnv, deps: HandlerDeps): Promise<Caller> {
	try {
		return await callerOf(request, env, bearer(request), deps);
	} catch (error) {
		if (!(error instanceof Problem && error.status === 401)) throw error;
		// Only refused callers are counted and slowed; a valid token is never blocked here.
		const now = (deps.now ?? Date.now)();
		const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
		const slot = anonymous.get(ip);
		const window = slot && now - slot.start < 60_000 ? slot : { start: now, count: 0 };
		window.count++;
		if (anonymous.size > 10_000) anonymous.clear();
		anonymous.set(ip, window);
		if (window.count > ANONYMOUS_PER_MINUTE) {
			throw tooMany(
				'Too many unauthenticated requests from this address',
				window.start + 60_000 - now
			);
		}
		throw error;
	}
}

/**
 * Before an explanation is charged: the caller's hourly limits, then the
 * one-at-a-time lock. Returns the release function (a no-op when billing is
 * off). Throws a 429 whose Retry-After is when every limit that binds frees
 * up (the latest of them), never sooner. The failure limit counts only what a
 * caller can cause: a provider failure (`upstream`) is ours, not theirs, and
 * counts only toward the overall hourly limit.
 */
async function explainGate(caller: Caller, env: ElumeEnv, deps: HandlerDeps, holder: string) {
	if (!caller.ledger) return async () => {};
	const now = (deps.now ?? Date.now)();
	const hour = 3_600_000;
	const db = env.DB as SqlDb;
	const { all, failures, nothingToAdd } = await recentAttempts(db, caller.user, now - hour);
	const binding: { frees: number; message: string }[] = [];
	const limit = (times: number[], max: number, message: string) => {
		if (times.length >= max) binding.push({ frees: times[times.length - max] + hour, message });
	};
	limit(
		failures,
		AI_LIMITS.failuresPerHour,
		'Too many explanations failed verification in the last hour; try again later'
	);
	limit(
		nothingToAdd,
		AI_LIMITS.nothingToAddPerHour,
		'Too many explanations with nothing to add in the last hour; try again later'
	);
	limit(all, AI_LIMITS.explainsPerHour, 'Hourly explanation limit reached');
	if (binding.length > 0) {
		const last = binding.reduce((a, b) => (b.frees > a.frees ? b : a));
		throw tooMany(last.message, last.frees - now);
	}
	const ledger = caller.ledger;
	if (!(await ledger.acquire(caller.user, 'explain', holder, AI_LIMITS.lockMs))) {
		// Free by then at the latest: released when the running one ends, taken
		// over once it expires (`lockMs` outlasts the explanation's deadline).
		const until = (await ledger.lockedUntil(caller.user, 'explain')) ?? now;
		throw tooMany('An explanation for this account is already running', until - now);
	}
	return () => ledger.release(caller.user, 'explain', holder).catch(() => {});
}

const aiConfigured = (env: ElumeEnv) => Boolean(env.openrouter_key?.trim());

/**
 * What the AI layer is, for the privacy text: whether it runs, where the
 * report goes, and which models write and check. The models are the AI
 * layer's own exported defaults (writer and verifier) unless the environment
 * names others: exactly the models `explain()` will call.
 */
export function aiOf(env: ElumeEnv) {
	return { enabled: aiConfigured(env), provider: 'openrouter' as const, ...aiModels(env) };
}

/** ExplainError → the API's answer (no charge in every case). */
export function explainProblem(error: ExplainError): Problem {
	switch (error.code) {
		case 'not_configured':
			return new Problem(503, 'not_configured', 'Explanations are not configured on this server');
		case 'upstream':
			return new Problem(503, 'upstream', 'The model could not explain this report; try again');
		case 'unfaithful':
			return new Problem(
				502,
				'unfaithful',
				'No explanation survived the check against the evidence; nothing was charged'
			);
		case 'too_large':
			return new Problem(413, 'too_large', 'The report is too large to explain');
		case 'invalid_request':
			return new Problem(400, 'invalid_request', error.message);
		default:
			return new Problem(503, 'upstream', 'The explanation failed');
	}
}

const asReport = (value: unknown) => value as ExplainReport;

/** The five layers' headlines only: the short answer's view of `layers`. */
const LAYERS = ['facts', 'simulation', 'declarations', 'interpretation', 'unknown'] as const;
function headlinesOf(layers: unknown) {
	if (!layers || typeof layers !== 'object') return null;
	const all = layers as Record<string, { headline?: unknown } | undefined>;
	return Object.fromEntries(
		LAYERS.map((name) => [name, { headline: all[name]?.headline ?? null }])
	);
}

/** The explanation outcome that is a valid answer and never charged. */
const NOTHING_TO_ADD = 'nothing_to_add';

function aiLogOf(caller: Caller, env: ElumeEnv, deps: HandlerDeps): AiUsageLog {
	if (deps.aiLog) return deps.aiLog;
	const off = caller.billing.mode === 'off';
	return new AiUsageLog((env.DB as SqlDb | undefined) ?? null, { print: off });
}

/**
 * Runs the AI layer and records what it cost, accepted or not, before any
 * charging decision. Returns the explanation and the run's id (for the
 * charge), or throws the ExplainError after recording it.
 */
async function explainRecorded(
	report: unknown,
	locale: string,
	env: ElumeEnv,
	deps: HandlerDeps,
	ctx: {
		caller: Caller;
		route: AiRoute;
		requestId: string;
		evidenceItems: number;
		log: AiUsageLog;
		/** The caller's request: when it goes away, the model calls stop. */
		signal?: AbortSignal;
	}
): Promise<{ explanation: Explanation; runId: string; outcome: string }> {
	const runId = crypto.randomUUID();
	const base = {
		id: runId,
		createdAt: (deps.now ?? Date.now)(),
		user: ctx.caller.billing.mode === 'off' ? null : ctx.caller.user,
		route: ctx.route,
		locale,
		evidenceItems: ctx.evidenceItems,
		requestId: ctx.requestId
	};
	// The server's backstop on the model calls (the AI loop has its own, shorter one).
	const deadline = AbortSignal.timeout(deps.explainDeadlineMs ?? EXPLAIN_DEADLINE_MS);
	const stop = ctx.signal ? AbortSignal.any([deadline, ctx.signal]) : deadline;
	const upstream = deps.fetch ?? ((input, init) => fetch(input, init));
	const bounded: Fetch = (input, init) =>
		upstream(input, {
			...init,
			signal: init?.signal ? AbortSignal.any([init.signal, stop]) : stop
		});
	// Verified readings of a function are kept in D1, paid once per function version.
	const db = (env.DB as SqlDb | undefined) ?? null;
	// Readings (per function version) in D1 for every route: they come from verified
	// sources, not from the report. The claims cache (D1) only for a report this
	// server's engine produced in this request; a posted report's claims stay in a
	// store of this request alone.
	const trusted = ctx.route === 'inspect';
	const next = !trusted
		? new WithoutClaims(ISOLATE_STORE)
		: db
			? new D1ClaimsStore(db, ISOLATE_STORE)
			: ISOLATE_STORE;
	const store = deps.readingStore ?? (db ? new D1ReadingStore(db, next) : next);
	// Settled by the deadline even if the AI layer were to ignore its signal.
	let unhook = () => {};
	const stopped = new Promise<never>((_, reject) => {
		const fail = () => reject(stop.reason);
		if (stop.aborted) fail();
		stop.addEventListener('abort', fail, { once: true });
		unhook = () => stop.removeEventListener('abort', fail);
	});
	stopped.catch(() => {});
	try {
		const { explanation, usage } = await Promise.race([
			(deps.explain ?? explainReport)(asReport(report), locale, env, bounded, {
				store,
				...(trusted ? { trusted: true } : { claimsStore: new MemoryStore(16, POSTED_CLAIMS_BYTES) })
			}),
			stopped
		]);
		// A skipped explanation (the overview says it all) is `nothing_to_add` with no calls.
		const outcome = usage?.outcome ?? 'accepted';
		await ctx.log.record({
			...base,
			outcome,
			usage: usage ?? null,
			sourceFetches: usage?.sourceFetches ?? 0
		});
		// usage.cache stays in the ledger row; it is never sent to the caller.
		return { explanation, runId, outcome };
	} catch (error) {
		// Out of time, or the caller went away: not the model's answer, so recorded
		// as `timeout` / `aborted` and reported as an upstream failure (not charged).
		const cut = ctx.signal?.aborted ? 'aborted' : deadline.aborted ? 'timeout' : null;
		// Anything else that is not an ExplainError is an AI failure all the same
		// (unfaithful, not charged): it must never fail the inspection around it.
		if (!cut && !(error instanceof ExplainError)) {
			console.error('[ai] the explanation failed', error instanceof Error ? error.message : error);
		}
		const failure =
			error instanceof ExplainError && !cut
				? error
				: cut
					? new ExplainError(
							'upstream',
							cut === 'timeout' ? 'the explanation ran out of time' : 'the request was cancelled',
							{ cause: error, ...(error instanceof ExplainError && { usage: error.usage }) }
						)
					: new ExplainError('unfaithful', 'the explanation failed', { cause: error });
		const code = failure.code;
		const usage = failure.usage ?? null;
		// Failed runs are never charged, and still cost what the model calls cost.
		await ctx.log.record({
			...base,
			outcome: cut ?? usage?.outcome ?? code,
			usage,
			sourceFetches: usage?.sourceFetches ?? 0,
			charged: { kind: 'none', amount: 0 }
		});
		throw failure;
	} finally {
		unhook();
	}
}

/** A posted report's claims, kept for its own request only (as the AI layer's default). */
export const POSTED_CLAIMS_BYTES = 1024 * 1024;

/** What the caller paid for the explanation, for the cost log: none when it was given back. */
const explainCharge = (ticket: Ticket, kept: boolean) =>
	!kept ? { kind: 'none', amount: 0 } : (ticket.sourceOf('explain') ?? { kind: 'free', amount: 0 });

// ---------------------------------------------------------------------------
// POST /api/v1/inspect
// ---------------------------------------------------------------------------

export async function handleInspect(
	request: Request,
	env: ElumeEnv,
	deps: HandlerDeps
): Promise<Response> {
	const { raw, body } = await readJsonObject(request, INSPECT_MAX_BODY);
	const parsed = parseInspect(body);
	const key = idempotencyKey(request);
	const caller = await authenticate(request, env, deps);
	if (parsed.explain && !aiConfigured(env)) {
		throw new Problem(503, 'not_configured', 'Explanations are not configured on this server');
	}

	const engineDeps: EngineDeps = {
		fetch: deps.fetch,
		alchemyKey: env.alchemy_key?.trim() || undefined,
		deadlineMs: deps.deadlineMs ?? DEFAULT_DEADLINE_MS,
		subrequestBudget: deps.subrequestBudget,
		now: deps.now,
		inspections: deps.inspections,
		inspectionWaitMs: deps.inspectionWaitMs
	};
	const inspection = await ServerInspection.prepare(parsed.input, engineDeps);
	let release = async () => {};
	try {
		if (inspection.settingsError) {
			throw new Problem(400, 'invalid_request', inspection.settingsError);
		}
		if (!inspection.canInspect) throw new Problem(400, 'invalid_request', 'Nothing to inspect');

		const meters: Meter[] = parsed.explain ? ['inspect', 'explain'] : ['inspect'];
		const ticket = await reserve(caller, {
			meters,
			key,
			fingerprint: await sha256Hex(raw),
			now: deps.now,
			waitUntil: deps.waitUntil
		});

		let charged: Charged;
		let result;
		try {
			const run = await inspection.run().catch((error: unknown) => {
				if (!(error instanceof EngineBusy)) throw error;
				// Refunded below like any failure before a report: nothing was asked.
				throw new Problem(
					503,
					'busy',
					`${error.message}; try again shortly`,
					{ retryAfter: BUSY_RETRY_S },
					{ 'retry-after': String(BUSY_RETRY_S) }
				);
			});
			inspection.dispose();
			if (run.report.kind !== 'Classified') {
				await ticket.refund();
				const error = run.report.kind === 'Failed' ? run.report.value : null;
				throw new Problem(
					400,
					'invalid_request',
					error ? `${String(error.title)}: ${String(error.detail)}` : 'Nothing to inspect',
					{ report: run.report }
				);
			}
			const evidence = evidenceOf(asReport(run.report));
			let explanation: Explanation | null = null;
			let explanationError: { code: string; error: string; retryAfter?: number } | null = null;
			let aiRun: { id: string; log: AiUsageLog } | null = null;
			const giveBack: Meter[] = [];
			if (parsed.explain) {
				// Gated only now, after the inspection: a limit (or another
				// explanation running) withholds the explanation, never the report.
				try {
					release = await explainGate(caller, env, deps, key ?? crypto.randomUUID());
				} catch (error) {
					if (!(error instanceof Problem && error.status === 429)) throw error;
					explanationError = {
						code: error.code,
						error: error.message,
						retryAfter: Number(error.details.retryAfter)
					};
				}
			}
			if (parsed.explain && !explanationError) {
				const log = aiLogOf(caller, env, deps);
				try {
					const done = await explainRecorded(run.report, parsed.locale, env, deps, {
						caller,
						route: 'inspect',
						signal: request.signal,
						requestId: ticket.id,
						evidenceItems: evidence.length,
						log
					});
					explanation = done.explanation;
					aiRun = { id: done.runId, log };
					// Nothing to add (the brief says it all): not charged, the inspection is.
					if (done.outcome === NOTHING_TO_ADD) giveBack.push('explain');
				} catch (error) {
					if (!(error instanceof ExplainError)) throw error;
					// The report stands; only the explanation is missing, and not charged.
					const problem = explainProblem(error);
					explanationError = { code: problem.code, error: problem.message };
				}
			}
			if (explanationError) giveBack.push('explain');
			charged = await ticket.keep(giveBack);
			if (aiRun) {
				await aiRun.log.setCharged(aiRun.id, explainCharge(ticket, !giveBack.includes('explain')));
			}
			const meta = {
				complete: run.complete,
				pending: run.pending,
				elapsedMs: run.elapsedMs,
				engine: ENGINE,
				ranOn: 'server',
				sources: 'trusted-channel',
				charged,
				subrequests: run.subrequests,
				...(explanationError && { explanationError })
			};
			// The short answer: the core's brief (what to show a person), the gist
			// behind it, and the cards of the parties it names.
			const value = run.report.value;
			result =
				parsed.fields === 'gist'
					? {
							overview: value.overview ?? null,
							layers: headlinesOf(value.layers),
							brief: value.brief ?? null,
							gist: value.gist ?? null,
							accounts: value.accounts ?? [],
							...(parsed.explain && { explanation }),
							meta
						}
					: { report: run.report, evidence, explanation, meta };
		} catch (error) {
			if (!(error instanceof Problem && error.status === 400))
				await ticket.refund().catch(logRefund);
			throw error;
		}
		return json(result);
	} finally {
		inspection.dispose();
		await release();
	}
}

/**
 * Retry-After for `busy`: a guess, said as one in the docs. An inspection
 * takes 15–45 s, and a request has waited INSPECTION_WAIT_MS before this.
 */
const BUSY_RETRY_S = 15;

const logRefund = (error: unknown) =>
	console.error('[api] a refund failed', error instanceof Error ? error.message : error);

// ---------------------------------------------------------------------------
// POST /api/v1/explain
// ---------------------------------------------------------------------------

export async function handleExplain(
	request: Request,
	env: ElumeEnv,
	deps: HandlerDeps
): Promise<Response> {
	const { raw, body } = await readJsonObject(request, EXPLAIN_MAX_BODY);
	const { report, locale } = parseExplain(body);
	const key = idempotencyKey(request);
	const caller = await authenticate(request, env, deps);
	if (!aiConfigured(env)) {
		throw new Problem(503, 'not_configured', 'Explanations are not configured on this server');
	}
	// Recomputed here from the posted report: ids from a client are never trusted.
	// An explanation attests only to the report it was given: a client can post
	// any report. The evidence is recomputed from it, never taken from the client.
	const evidence = evidenceOf(asReport(report));
	const release = await explainGate(caller, env, deps, key ?? crypto.randomUUID());
	try {
		const ticket = await reserve(caller, {
			meters: ['explain'],
			key,
			fingerprint: await sha256Hex(raw),
			now: deps.now,
			waitUntil: deps.waitUntil
		});
		const log = aiLogOf(caller, env, deps);
		let done: Awaited<ReturnType<typeof explainRecorded>>;
		try {
			done = await explainRecorded(report, locale, env, deps, {
				caller,
				route: 'explain',
				signal: request.signal,
				requestId: ticket.id,
				evidenceItems: evidence.length,
				log
			});
		} catch (error) {
			// Recorded with its full cost above; the caller is not charged.
			await ticket.refund().catch(logRefund);
			if (error instanceof ExplainError) throw explainProblem(error);
			throw error;
		}
		if (done.outcome === NOTHING_TO_ADD) {
			// The brief already says everything: a valid answer, and not charged.
			await ticket.refund();
			await log.setCharged(done.runId, { kind: 'none', amount: 0 });
			const charged: Charged = { kind: 'free', amount: 0, remaining: null, reason: NOTHING_TO_ADD };
			return json({ explanation: done.explanation, evidence, charged });
		}
		let charged: Charged;
		try {
			charged = await ticket.keep();
		} catch (error) {
			await ticket.refund().catch(logRefund);
			throw error;
		}
		await log.setCharged(done.runId, explainCharge(ticket, true));
		return json({ explanation: done.explanation, evidence, charged });
	} finally {
		await release();
	}
}

// ---------------------------------------------------------------------------
// GET /api/v1/account
// ---------------------------------------------------------------------------

export async function handleAccount(
	request: Request,
	env: ElumeEnv,
	deps: HandlerDeps
): Promise<Response> {
	const url = new URL(request.url);
	const caller = await authenticate(request, env, deps);
	if (!caller.sub3 || !caller.ledger) {
		return json({
			address: caller.user,
			membership: null,
			allowance: null,
			credits: 0,
			purchase: { subscribe: [], packs: [] },
			billing: 'off',
			pending: false
		});
	}
	return json(await accountOf(caller, caller.sub3, caller.ledger, url, deps));
}

async function accountOf(caller: Caller, sub3: Sub3, ledger: Ledger, url: URL, deps: HandlerDeps) {
	const fresh = url.searchParams.get('fresh') === '1';
	const payer = url.searchParams.get('payer');
	const orderId = url.searchParams.get('orderId');
	let pending = false;
	if (payer || orderId) {
		// After a checkout: never trust the result, look the order up.
		({ pending } = await sub3.afterCheckout(ledger, caller.user, {
			payer: payer ?? '',
			orderId: orderId ?? ''
		}));
	}
	const sync = await sub3.syncPacks(ledger, caller.user, { force: fresh || Boolean(payer) });
	const access = await sub3.access(caller.user, { fresh });
	const now = (deps.now ?? Date.now)();
	const can = entitlements(access, Math.floor(now / 1000));
	const [balances, items, network] = await Promise.all([
		ledger.balances(caller.user, can.cycle, can.quota),
		sub3.items(),
		sub3.network()
	]);
	const m = access.membership;
	return {
		address: caller.user,
		membership: m ? { active: can.member, tier: m.tier, level: m.level, end: m.end } : null,
		allowance:
			can.cycle && balances.used
				? {
						explain: { used: balances.used.explain, limit: can.quota.explain ?? 0 },
						inspect: { used: balances.used.inspect, limit: can.quota.inspect ?? 0 }
					}
				: null,
		credits: balances.credits,
		purchase: {
			subscribe: items
				.filter((item) => item.kind === 'tier')
				.map((item) => ({
					item: item.key,
					title: item.name,
					price: item.price,
					level: item.level,
					url: sub3.checkoutUrl(item.key, caller.user)
				})),
			packs: items
				.filter((item) => item.kind === 'pack')
				.map((item) => ({
					item: item.key,
					title: item.name,
					price: item.price,
					credits: item.credits,
					url: sub3.checkoutUrl(item.key, caller.user),
					x402: network.router ? sub3.x402Url(item.key, caller.user) : null
				}))
		},
		billing: caller.billing.mode,
		/** A checkout result still confirming, or pack orders still confirming. */
		/** null: not asked this time (sync throttled); unknown, not "none". */
		pending: pending || (sync.pending === null ? null : sync.pending > 0)
	};
}

// ---------------------------------------------------------------------------
// GET /api/v1/config
// ---------------------------------------------------------------------------

export function configOf(request: Request, env: ElumeEnv, deps: Pick<HandlerDeps, 'dev'>) {
	const billing = billingOf(env, { host: new URL(request.url).host, dev: deps.dev });
	const sub3 =
		billing.mode === 'live' || billing.mode === 'sandbox'
			? (() => {
					const client = sub3For(billing.config);
					const requestOrigin = new URL(request.url).origin;
					return {
						site: billing.config.site,
						api: billing.config.api,
						product: billing.config.product,
						/** The configured session-token audience (APP_ORIGIN): sign in for exactly this. */
						origin: billing.config.origin,
						audience: billing.config.origin,
						/** The origin this request arrived on (a preview, workers.dev, localhost…). */
						requestOrigin,
						/** true: this deployment answers on another origin than its audience. */
						originMismatch: requestOrigin !== billing.config.origin,
						loginUrl: client.loginUrl()
					};
				})()
			: null;
	return {
		billing: billing.mode,
		sub3,
		ai: aiOf(env),
		/** Every host an inspection, an explanation or sign-in can contact (#lib/hosts.ts). */
		hosts: HOSTS,
		/** Credits per action; the dollar prices are added by `configWithPrices` (they need sub3's product). */
		prices: { ...PRICES, ...NO_PRICES },
		engine: ENGINE,
		deadlineMs: DEFAULT_DEADLINE_MS,
		limits: { inspectBody: INSPECT_MAX_BODY, explainBody: EXPLAIN_MAX_BODY }
	};
}

// ---------------------------------------------------------------------------
// GET /api/v1/admin/ai-usage (owner only; not in the public docs)
// ---------------------------------------------------------------------------

const ADDRESS = /^0x[0-9a-f]{40}$/;

export async function handleAiUsage(
	request: Request,
	env: ElumeEnv & { ELUME_ADMINS?: string },
	deps: HandlerDeps
): Promise<Response> {
	const admins = new Set(
		(env.ELUME_ADMINS ?? '')
			.split(',')
			.map((a) => a.trim().toLowerCase())
			.filter((a) => ADDRESS.test(a))
	);
	// Unset: the endpoint does not exist.
	if (!admins.size) throw new Problem(404, 'not_found', 'Not found');
	// Anyone but an admin, signed in or not, sees no endpoint here.
	const caller = await callerOf(request, env, bearer(request), deps).catch((error: unknown) => {
		throw error instanceof Problem && error.status === 401
			? new Problem(404, 'not_found', 'Not found')
			: error;
	});
	if (!admins.has(caller.user)) throw new Problem(404, 'not_found', 'Not found');
	const range = reportRange(new URL(request.url), (deps.now ?? Date.now)());
	const db = (env.DB as SqlDb | undefined) ?? null;
	try {
		return json(await usageReport(db, range));
	} catch (error) {
		// Local development without the tables: this isolate's memory log.
		if (caller.billing.mode !== 'off') throw error;
		console.warn(
			'[ai-usage] D1 not readable, reporting memory',
			error instanceof Error ? error.message : error
		);
		return json(await usageReport(null, range));
	}
}

/** How long /api/v1/config waits for sub3's product on a cold cache before answering without dollar prices. */
export const PRICES_WAIT_MS = 3_000;

/**
 * GET /api/v1/config with the dollar prices: from the product's active items
 * (cached a minute). On a cold cache it waits at most PRICES_WAIT_MS, then
 * answers with `usd: null` (the read goes on and fills the cache).
 */
export async function configWithPrices(request: Request, env: ElumeEnv, deps: HandlerDeps) {
	const config = configOf(request, env, deps);
	const billing = billingOf(env, { host: new URL(request.url).host, dev: deps.dev });
	if (billing.mode !== 'live' && billing.mode !== 'sandbox') return config;
	const sub3 = deps.sub3 ?? sub3For(billing.config);
	const items = sub3.items().catch(() => null);
	const waited = await Promise.race([
		items,
		new Promise<null>((done) => setTimeout(() => done(null), deps.pricesWaitMs ?? PRICES_WAIT_MS))
	]);
	return { ...config, prices: { ...config.prices, ...(waited ? usdPrices(waited) : NO_PRICES) } };
}
