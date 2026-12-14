/**
 * The /api/v1 endpoints, independent of SvelteKit so they can be tested with
 * a plain `Request`: the +server.ts files only pass the platform env in.
 */
import { evidenceOf } from '#lib/explain/evidence.ts';
import type { ReportJson as ExplainReport } from '#lib/explain/types.ts';
import {
	ExplainError,
	aiModels,
	explain as explainReport,
	explanationVersion
} from '#lib/server/ai/index.ts';
import { NOTHING_ATTEMPTS, ResultCache, type StoredExplain } from './result-cache.ts';
import type { Explanation, PlainParagraph } from '#lib/explain/types.ts';
import type { SourceStore } from '#lib/server/ai/index.ts';
import { ISOLATE_STORE, MemoryStore } from '#lib/server/ai/source/store.ts';
import { D1ClaimsStore, WithoutClaims } from './claims-store.ts';
import { D1ReadingStore } from './reading-store.ts';
import { AiUsageLog, recentAttempts, reportRange, usageReport, type AiRoute } from './ai-usage.ts';
import { CORS, KIB, bearer, idempotencyKey, json, readJsonObject, sha256Hex } from './api.ts';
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
import { requestKeyOf } from './request-key.ts';
import {
	AI_LIMITS,
	ANONYMOUS_PER_MINUTE,
	CHARGED_OUTCOMES,
	EXPLAIN_DEADLINE_MS,
	PRICE,
	SAME_REQUEST_MS
} from './pricing.ts';
import { HOSTS } from '#lib/hosts.ts';
import { alchemyUrl } from './alchemy.ts';
import { NO_PRICES, usdPrices } from './prices.ts';
import { Problem } from './problem.ts';
import { billingOf, entitlements, sub3For, type ElumeEnv, type Sub3 } from './sub3.ts';
import type { Ledger, SqlDb } from './ledger.ts';
import type { Fetch } from './transport.ts';
import { clientCallerOf, isClientToken } from './clients.ts';
import { HANDED_MAX_BODY, handedRequest } from './handed-requests.ts';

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
		// A client credential (clients.ts) reads as its address here, and is accepted nowhere else.
		const token = bearer(request);
		if (isClientToken(token)) return await clientCallerOf(request, env, token, deps);
		return await callerOf(request, env, token, deps);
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
	if (!caller.ledger) return Object.assign(async () => {}, { held: async () => {} });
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
	if (!(await ledger.acquire(caller.user, 'explain', holder, AI_LIMITS.lockMs))) throw await busy();
	const release = () => ledger.release(caller.user, 'explain', holder).catch(() => {});
	return Object.assign(release, {
		/**
		 * Before a point is taken: the lock is still this run's, held `lockMs` again from now. A run
		 * slowed past `lockMs` (sub3, D1, a stalled stream) whose lock another run of this account
		 * took over is refunded and refused here (429, as the other one runs): two runs of one
		 * request would otherwise both be charged (`counted` sees only settled ones).
		 */
		async held(): Promise<void> {
			if (await ledger.renew(caller.user, 'explain', holder, AI_LIMITS.lockMs)) return;
			throw await busy();
		}
	});

	async function busy() {
		// Free by then at the latest: released when the running one ends, taken
		// over once it expires (`lockMs` outlasts the explanation's deadline).
		const at = (deps.now ?? Date.now)();
		const until = (await ledger.lockedUntil(caller.user, 'explain')) ?? at;
		return tooMany('An explanation for this account is already running', until - at);
	}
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

/** What an upstream failure was, in the API's words (never the provider's text, never a key). */
const UPSTREAM_SAYS: Partial<Record<string, string>> = {
	provider_refused_region:
		'The AI provider refused the request for this server’s region; try again later',
	provider_refused: 'The AI provider refused the request',
	provider_rate_limited: 'The AI provider is rate limiting; try again shortly',
	provider_timeout: 'The AI provider did not answer in time; try again',
	provider_unreachable: 'The AI provider could not be reached; try again',
	provider_error: 'The AI provider failed; try again',
	model_declined: 'The model declined to answer',
	verifier_no_verdict: 'The checking model gave no verdict; try again',
	deadline: 'The explanation ran out of time; try again',
	cancelled: 'The request was cancelled'
};

/**
 * ExplainError → the API's answer, with the typed `reason` (what was charged is the
 * route's to say: /explain spends no point on it; /inspect's point is for the report)
 * (`ExplainReason`: `provider_refused_region`, `writer_rejected:<rule>`, `deadline`, …).
 */
export function explainProblem(error: ExplainError): Problem {
	const reason = { reason: error.reason };
	switch (error.code) {
		case 'not_configured':
			return new Problem(
				503,
				'not_configured',
				'Explanations are not configured on this server',
				reason
			);
		case 'upstream':
			return new Problem(
				503,
				'upstream',
				UPSTREAM_SAYS[error.reason] ?? 'The model could not explain this report; try again',
				reason
			);
		case 'unfaithful':
			return new Problem(
				502,
				'unfaithful',
				'No explanation survived the check against the evidence',
				reason
			);
		case 'too_large':
			return new Problem(413, 'too_large', 'The report is too large to explain', reason);
		case 'invalid_request':
			return new Problem(400, 'invalid_request', error.message, reason);
		default:
			return new Problem(503, 'upstream', 'The explanation failed', reason);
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

/**
 * One `eth_call` at the latest block through the server's private RPC, for the AI layer's
 * source reading (where a contract's fallback hands a call on). The URL holds the key: never
 * logged; any failure is null.
 */
function aiRpc(key: string, send: Fetch) {
	return async (chainId: string, call: { to: string; data: string }): Promise<string | null> => {
		const url = alchemyUrl(chainId, key);
		if (!url) return null;
		try {
			const response = await send(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					method: 'eth_call',
					params: [{ to: call.to, data: call.data }, 'latest']
				})
			});
			const body = (await response.json()) as { result?: unknown };
			return typeof body.result === 'string' ? body.result : null;
		} catch {
			return null;
		}
	};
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
		/** Progressive: the first sentence, as soon as it passed the checks. */
		onFirst?: (first: PlainParagraph) => Promise<void>;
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
				...(env.alchemy_key?.trim() && { rpc: aiRpc(env.alchemy_key.trim(), bounded) }),
				...(trusted
					? { trusted: true }
					: { claimsStore: new MemoryStore(16, POSTED_CLAIMS_BYTES) }),
				...(ctx.onFirst && { onFirst: ctx.onFirst })
			}),
			stopped
		]);
		// A skipped explanation (the overview says it all) is `nothing_to_add` with no calls.
		const outcome = usage?.outcome ?? 'accepted';
		await ctx.log.record({
			...base,
			outcome,
			usage: usage ?? null,
			sourceFetches: usage?.sourceFetches ?? 0,
			reason: usage?.reason ?? null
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
							{
								cause: error,
								reason: cut === 'timeout' ? 'deadline' : 'cancelled',
								...(error instanceof ExplainError && { usage: error.usage })
							}
						)
					: new ExplainError('unfaithful', 'the explanation failed', {
							cause: error,
							reason: 'internal'
						});
		const code = failure.code;
		const usage = failure.usage ?? null;
		// Failed runs are never charged, and still cost what the model calls cost.
		await ctx.log.record({
			...base,
			outcome: cut ?? usage?.outcome ?? code,
			usage,
			sourceFetches: usage?.sourceFetches ?? 0,
			charged: { kind: 'none', amount: 0 },
			reason: failure.reason
		});
		// One line per failed run: the typed reason and the calls' own errors (status words only).
		console.warn(
			JSON.stringify({
				event: 'ai_failed',
				id: runId,
				route: ctx.route,
				code,
				reason: failure.reason,
				calls: (usage?.calls ?? []).map(
					(c) => `${c.step}:${c.ok ? 'ok' : (c.error ?? 'failed').slice(0, 80)}`
				)
			})
		);
		throw failure;
	} finally {
		unhook();
	}
}

/** A posted report's claims, kept for its own request only (as the AI layer's default). */
export const POSTED_CLAIMS_BYTES = 1024 * 1024;

/** What the caller paid, for the cost log: where the point came from, `repeat`, `free`, or `none` when given back. */
const explainCharge = (ticket: Ticket, kept: boolean) =>
	!kept
		? { kind: 'none', amount: 0 }
		: ticket.source
			? { kind: ticket.source, amount: PRICE.perRequest }
			: { kind: ticket.repeat !== null ? 'repeat' : 'free', amount: 0 };

// ---------------------------------------------------------------------------
// POST /api/v1/inspect
// ---------------------------------------------------------------------------

export async function handleInspect(
	request: Request,
	env: ElumeEnv,
	deps: HandlerDeps
): Promise<Response> {
	// A SignThis or AirKeys request (handed-requests.ts) may be up to 1 MiB; any other body 256 KiB.
	const { raw, body: received } = await readJsonObject(request, HANDED_MAX_BODY);
	const handed = handedRequest(received);
	if (!handed && new TextEncoder().encode(raw).length > INSPECT_MAX_BODY) {
		throw new Problem(413, 'too_large', `The body is larger than ${INSPECT_MAX_BODY / KIB} KiB`, {
			limit: INSPECT_MAX_BODY
		});
	}
	const body = handed?.body ?? received;
	const parsed = parseInspect(body);
	const key = idempotencyKey(request);
	const caller = await authenticate(request, env, deps);
	if (parsed.explain && !aiConfigured(env)) {
		throw new Problem(503, 'not_configured', 'Explanations are not configured on this server');
	}

	// This account's stored response of this same call within 24 hours: answered from D1 as it
	// was made (its report states its own block), with no engine run, no model call and no
	// point, even at 0 points. `fresh: true` runs it again, for a point.
	const results = env.DB ? new ResultCache(env.DB as SqlDb, { now: deps.now }) : null;
	const { fresh, ...asked } = parsed;
	const resultKey = {
		user: caller.user,
		requestKey: `inspect:${await sha256Hex(JSON.stringify(asked))}`,
		locale: parsed.locale,
		version: parsed.explain ? `${ENGINE}|${explanationVersion(env)}` : ENGINE
	};
	if (!fresh && results) {
		const stored = await results.get<StoredInspect>(resultKey);
		if (stored) {
			const charged: Charged = !caller.ledger
				? { kind: 'free', points: 0, reason: 'billing_off', left: null }
				: {
						kind: 'free',
						points: 0,
						reason: 'already_counted',
						countedAt: stored.madeAt,
						left: null
					};
			const response = stored.response as Record<string, unknown> & {
				meta: Record<string, unknown>;
			};
			if (parsed.explain && response.meta.explanationError && stored.report) {
				// The explanation was withheld or failed: retried on the stored report (no engine
				// run, not charged again: the point was for the report), within the hourly limits.
				const retried = await inspectExplanation(
					stored.report,
					parsed.locale,
					evidenceOf(asReport(stored.report)).length,
					{
						caller,
						env,
						deps,
						key,
						signal: request.signal,
						requestId: key ?? crypto.randomUUID()
					}
				);
				if (retried.aiRun)
					await retried.aiRun.log.setCharged(retried.aiRun.id, { kind: 'none', amount: 0 });
				const meta = { ...response.meta };
				delete meta.explanationError;
				response.explanation = retried.explanation;
				response.meta = {
					...meta,
					...(retried.explanationError && { explanationError: retried.explanationError })
				};
				// Within the window it was made in, not a new one.
				await results.put<StoredInspect>(
					resultKey,
					{ ...stored, response, ...(!retried.explanationError && { report: undefined }) },
					{ expiresAt: stored.madeAt + SAME_REQUEST_MS }
				);
			}
			const { meta, ...rest } = response;
			return json({
				...rest,
				...handed?.block,
				meta: { ...meta, charged, stored: { madeAt: stored.madeAt, block: stored.block } }
			});
		}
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
	try {
		if (inspection.settingsError) {
			throw new Problem(400, 'invalid_request', inspection.settingsError);
		}
		if (!inspection.canInspect) throw new Problem(400, 'invalid_request', 'Nothing to inspect');
		if (inspection.needsChain) {
			throw new Problem(
				400,
				'invalid_request',
				'chain is required with a transaction hash (or a link that names no network): the API does not look for it on every network',
				{ field: 'chain' }
			);
		}

		// One point for a call that returns a report, explained or not (pricing.ts); `fresh`
		// is a deliberate new run, charged even when the request was counted today.
		const ticket = await reserve(caller, {
			key,
			fingerprint: await sha256Hex(raw),
			again: fresh,
			now: deps.now,
			waitUntil: deps.waitUntil
		});

		let charged: Charged;
		let result;
		let block: string | null = null;
		let withoutExplanation: unknown = null;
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
			if (run.report.kind === 'Transaction') {
				// A transaction entered by its hash that is no report: not found there, a block's
				// hash, or no one's request (a deposit, a system transaction: its receipt only).
				await ticket.refund();
				const status = String((run.report.value.status as { kind?: string } | null)?.kind ?? '');
				const said = (run.report.value.statements as { value?: string }[] | undefined) ?? [];
				throw new Problem(
					status === 'NotFound' || status === 'IsBlock' ? 404 : 422,
					status === 'NotFound' || status === 'IsBlock' ? 'not_found' : 'not_a_request',
					said.map((s) => s.value ?? '').join(' ') || status,
					{ report: run.report }
				);
			}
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
			let explanationError: ExplanationError | null = null;
			let aiRun: { id: string; log: AiUsageLog; outcome: string } | null = null;
			if (parsed.explain) {
				({ explanation, explanationError, aiRun } = await inspectExplanation(
					run.report,
					parsed.locale,
					evidence.length,
					{ caller, env, deps, key, signal: request.signal, requestId: ticket.id }
				));
			}
			// The same request charged to this account within 24 hours: this call is free.
			charged = await ticket.keep({
				// The moment is part of which report it is (a mined input at "now" is another run).
				requestKey: await requestKeyOf(
					run.report.value,
					parsed.input.moment === 'now' ? `${parsed.input.at}|now` : parsed.input.at
				)
			});
			// The cost log ties the call's point to the explanation only when one was made.
			if (aiRun) {
				const made = charged.points > 0 && aiRun.outcome !== NOTHING_TO_ADD;
				await aiRun.log.setCharged(aiRun.id, explainCharge(ticket, made));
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
			block = simulatedBlock(value);
			if (explanationError) withoutExplanation = run.report;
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
		// Kept as answered (incomplete or with an explanation error too: a repeat is that
		// answer; `fresh` pays for another). Compressed; too large to keep: not kept.
		await results?.put<StoredInspect>(resultKey, {
			response: result,
			madeAt: (deps.now ?? Date.now)(),
			block,
			// Kept only while the explanation is missing, to retry it without the engine.
			...(withoutExplanation !== null && { report: withoutExplanation })
		});
		// What was computed from a SignThis or AirKeys request, beside the report (never stored).
		return json(handed ? { ...result, ...handed.block } : result);
	} finally {
		inspection.dispose();
	}
}

type ExplanationError = { code: string; error: string; retryAfter?: number; reason?: string };

/**
 * The explanation inside an inspect call: gated only after the inspection (a limit, or another
 * explanation running, withholds the explanation, never the report); its failure is said in
 * `meta.explanationError`, never the call's.
 */
async function inspectExplanation(
	report: unknown,
	locale: string,
	evidenceItems: number,
	ctx: {
		caller: Caller;
		env: ElumeEnv;
		deps: HandlerDeps;
		key: string | null;
		signal: AbortSignal;
		requestId: string;
	}
): Promise<{
	explanation: Explanation | null;
	explanationError: ExplanationError | null;
	aiRun: { id: string; log: AiUsageLog; outcome: string } | null;
}> {
	const { caller, env, deps } = ctx;
	let release: () => Promise<void>;
	try {
		release = await explainGate(caller, env, deps, ctx.key ?? crypto.randomUUID());
	} catch (error) {
		if (!(error instanceof Problem && error.status === 429)) throw error;
		return {
			explanation: null,
			explanationError: {
				code: error.code,
				error: error.message,
				retryAfter: Number(error.details.retryAfter)
			},
			aiRun: null
		};
	}
	try {
		const log = aiLogOf(caller, env, deps);
		try {
			const done = await explainRecorded(report, locale, env, deps, {
				caller,
				route: 'inspect',
				signal: ctx.signal,
				requestId: ctx.requestId,
				evidenceItems,
				log
			});
			return {
				explanation: done.explanation,
				explanationError: null,
				aiRun: { id: done.runId, log, outcome: done.outcome }
			};
		} catch (error) {
			if (!(error instanceof ExplainError)) throw error;
			// The report stands; only the explanation is missing (the point is for the report).
			const problem = explainProblem(error);
			return {
				explanation: null,
				explanationError: { code: problem.code, error: problem.message, reason: error.reason },
				aiRun: null
			};
		}
	} finally {
		await release();
	}
}

/** A stored inspect response (`ai_results`, under a key of its own). */
interface StoredInspect {
	response: unknown;
	madeAt: number;
	/** The block the simulation ran at, as the report states it (null: none said). */
	block: string | null;
	/** The report, kept only while its explanation is missing (withheld or failed). */
	report?: unknown;
}

/** The block the report's simulation ran at, when it says one. */
function simulatedBlock(value: Record<string, unknown>): string | null {
	const layers = value.layers as
		{ simulation?: { headline?: { conditions?: { block?: unknown }[] } } } | undefined;
	const block = layers?.simulation?.headline?.conditions?.find((c) => c?.block != null)?.block;
	return typeof block === 'string' || typeof block === 'number' ? String(block) : null;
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
	// Who asks first (u23 F18): a caller without a valid token gets 401, whatever the body.
	const caller = await authenticate(request, env, deps);
	const { raw, body } = await readJsonObject(request, EXPLAIN_MAX_BODY);
	const { report, locale, at, fresh } = parseExplain(body);
	const key = idempotencyKey(request);
	if (!aiConfigured(env)) {
		throw new Problem(503, 'not_configured', 'Explanations are not configured on this server');
	}
	// Recomputed here from the posted report: ids from a client are never trusted.
	// An explanation attests only to the report it was given: a client can post
	// any report. The evidence is recomputed from it, never taken from the client.
	const evidence = evidenceOf(asReport(report));
	const requestKey = await requestKeyOf(report.value, at);
	// The invariant: every model run is paid by a point, except these bounded cases. This
	// account's own stored outcome of this request in this locale within 24 hours answers at
	// once (one D1 read: no model, no source fetch, no point, no hourly slot), even at 0
	// points: an accepted explanation unless `fresh` asks for a new one, or "nothing
	// produced" once NOTHING_ATTEMPTS runs made nothing (fresh does not lift that bound).
	const results = env.DB ? new ResultCache(env.DB as SqlDb, { now: deps.now }) : null;
	const resultKey = { user: caller.user, requestKey, locale, version: explanationVersion(env) };
	const stored = results ? await results.get<StoredExplain>(resultKey) : undefined;
	const storedCharge = (reason: 'already_counted' | 'nothing_produced', at: number): Charged =>
		!caller.ledger
			? { kind: 'free', points: 0, reason: 'billing_off', left: null }
			: reason === 'already_counted'
				? { kind: 'free', points: 0, reason, countedAt: at, left: null }
				: { kind: 'free', points: 0, reason, left: null };
	if (stored?.kind === 'explained' && !fresh) {
		return json({
			explanation: stored.explanation,
			evidence,
			charged: storedCharge('already_counted', stored.madeAt),
			cached: true,
			madeAt: stored.madeAt
		});
	}
	if (stored?.kind === 'nothing' && stored.attempts >= NOTHING_ATTEMPTS) {
		return json({
			explanation: stored.explanation,
			evidence,
			charged: storedCharge('nothing_produced', stored.madeAt),
			cached: true,
			madeAt: stored.madeAt,
			exhausted: true
		});
	}
	const release = await explainGate(caller, env, deps, key ?? crypto.randomUUID());
	// One point for an explanation made. Free: this request already counted for this account
	// within 24 hours and not yet explained in this locale (the other language), or nothing
	// made. Re-explain (`fresh` over a stored explanation) is a new run, charged like a first.
	let ticket: Ticket;
	try {
		ticket = await reserve(caller, {
			key,
			fingerprint: await sha256Hex(raw),
			requestKey,
			again: fresh && stored?.kind === 'explained',
			now: deps.now,
			waitUntil: deps.waitUntil
		});
		// Still this run's lock after the reservation (sub3 and D1 were asked): else refunded.
		await release.held().catch(async (error: unknown) => {
			await ticket.refund().catch(logRefund);
			throw error;
		});
	} catch (error) {
		await release();
		throw error;
	}
	/**
	 * The run, to its final answer (thrown as a Problem when it fails). `emit`: progressive, the
	 * first sentence is sent (and its point taken, once) as soon as it passed the checks.
	 */
	const finish = async (
		emit?: (body: Record<string, unknown>) => Promise<void>
	): Promise<Record<string, unknown>> => {
		const log = aiLogOf(caller, env, deps);
		let first: { explanation: Explanation; charged: Charged } | null = null;
		const onFirst = emit
			? async (plain: PlainParagraph) => {
					let charged: Charged;
					try {
						await release.held();
						charged = await ticket.keep();
					} catch {
						return; // settled at the end instead
					}
					const explanation = {
						locale,
						lines: [],
						more: { risks: 0, unknowns: 0 },
						verified: true,
						degraded: false,
						turns: 0,
						model: 'plain',
						plain
					} as unknown as Explanation;
					first = { explanation, charged };
					await emit({ explanation, evidence, charged, partial: true });
				}
			: undefined;
		let done: Awaited<ReturnType<typeof explainRecorded>>;
		try {
			done = await explainRecorded(report, locale, env, deps, {
				caller,
				route: 'explain',
				signal: request.signal,
				requestId: ticket.id,
				evidenceItems: evidence.length,
				log,
				...(onFirst && { onFirst })
			});
		} catch (error) {
			const shown = first as { explanation: Explanation; charged: Charged } | null;
			if (shown) {
				// The first sentence was shown and paid for: it is the answer (the rest ran out).
				await results?.put<StoredExplain>(resultKey, {
					kind: 'explained',
					explanation: shown.explanation,
					madeAt: (deps.now ?? Date.now)()
				});
				return { explanation: shown.explanation, evidence, charged: shown.charged };
			}
			// Recorded with its full cost above; the caller is not charged. Not counted as an
			// attempt (an outage is not this request's outcome); the hourly failure limit bounds it.
			await ticket.refund().catch(logRefund);
			if (error instanceof ExplainError) {
				const problem = explainProblem(error);
				problem.message = `${problem.message}; no point was used`;
				throw problem;
			}
			throw error;
		}
		const now = (deps.now ?? Date.now)();
		const shown = first as { explanation: Explanation; charged: Charged } | null;
		if (!CHARGED_OUTCOMES.includes(done.outcome) && !shown) {
			// Nothing produced (the brief already says everything, or nothing passed the
			// checks): a valid answer, and not charged. The AI layer's outcome says which.
			const charged = await ticket.free(
				done.outcome === NOTHING_TO_ADD ? NOTHING_TO_ADD : 'nothing_produced'
			);
			await log.setCharged(done.runId, { kind: 'none', amount: 0 });
			// A re-explain that made nothing changes nothing: the stored explanation stays the answer.
			if (stored?.kind === 'explained') {
				return {
					explanation: stored.explanation,
					evidence,
					charged,
					cached: true,
					madeAt: stored.madeAt
				};
			}
			const attempts = (stored?.kind === 'nothing' ? stored.attempts : 0) + 1;
			await results?.put<StoredExplain>(resultKey, {
				kind: 'nothing',
				attempts,
				explanation: done.explanation,
				madeAt: now
			});
			return {
				explanation: done.explanation,
				evidence,
				charged,
				...(attempts >= NOTHING_ATTEMPTS && { exhausted: true })
			};
		}
		let charged: Charged;
		if (shown) charged = shown.charged;
		else {
			try {
				await release.held();
				charged = await ticket.keep();
			} catch (error) {
				await ticket.refund().catch(logRefund);
				throw error;
			}
		}
		// The whole (both sentences); the first alone only if the whole lost its sentence.
		const explanation = shown && !done.explanation.plain ? shown.explanation : done.explanation;
		await log.setCharged(done.runId, explainCharge(ticket, true));
		await results?.put<StoredExplain>(resultKey, { kind: 'explained', explanation, madeAt: now });
		return { explanation, evidence, charged };
	};
	if (!(request.headers.get('accept') ?? '').includes('application/x-ndjson')) {
		try {
			return json(await finish());
		} finally {
			await release();
		}
	}
	// Progressive (NDJSON, one object a line): `{"event":"first", …}` when the first sentence
	// passed the checks, then `{"event":"done", …}` (the whole answer) or `{"event":"error", …}`.
	const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
	const writer = writable.getWriter();
	const encoder = new TextEncoder();
	const send = (o: Record<string, unknown>) =>
		writer.write(encoder.encode(`${JSON.stringify(o)}\n`)).catch(() => {});
	const task = finish((body) => send({ event: 'first', ...body }))
		.then((body) => send({ event: 'done', ...body }))
		.catch((error: unknown) => {
			const problem =
				error instanceof Problem
					? error
					: new Problem(500, 'internal', 'Something went wrong on this server');
			if (!(error instanceof Problem)) console.error('[api] unexpected error', error);
			return send({ event: 'error', status: problem.status, ...problem.body() });
		})
		.finally(async () => {
			await release();
			await writer.close().catch(() => {});
		});
	deps.waitUntil?.(task);
	return new Response(readable, {
		status: 200,
		headers: {
			'content-type': 'application/x-ndjson; charset=utf-8',
			'cache-control': 'no-store',
			...CORS
		}
	});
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
			points: null,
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
		ledger.balances(caller.user, can.cycle, can.quota, can.member),
		sub3.items(),
		sub3.network()
	]);
	const m = access.membership;
	return {
		address: caller.user,
		membership: m ? { active: can.member, tier: m.tier, level: m.level, end: m.end } : null,
		/** One balance: what can be spent now, and its parts. */
		points: {
			left: balances.left,
			/** This cycle's plan points: they expire at `ends` (Unix s). */
			plan: balances.plan ? { ...balances.plan, ends: can.cycleEnd } : null,
			/** Pack points held (never expire); spendable only while a plan is active. */
			pack: balances.pack,
			/** Pack points that cannot be spent now: no active plan. */
			frozen: balances.frozen
		},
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
				// A pack tops up a plan: without an active one no link is given (a payment
				// that arrives anyway is credited, frozen until a plan is active).
				.map((item) => ({
					item: item.key,
					title: item.name,
					price: item.price,
					points: item.credits,
					needsPlan: !can.member,
					url: can.member ? sub3.checkoutUrl(item.key, caller.user) : null,
					x402: can.member && network.router ? sub3.x402Url(item.key, caller.user) : null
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
		/** The single price in points; the dollar figures are added by `configWithPrices` (they need sub3's product). */
		prices: { ...PRICE, ...NO_PRICES },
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
