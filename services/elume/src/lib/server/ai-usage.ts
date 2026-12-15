/**
 * The AI cost log: one `ai_runs` row per explanation attempt and one
 * `ai_calls` row per model call (migrations/0002_ai_usage.sql). Ids and
 * numbers only, never report or explanation text.
 *
 * Without a working D1 (billing off, tables not migrated) runs go to an
 * in-memory log of this isolate instead, and in that case, or whenever
 * `print` is set, each run is also printed as one structured log line, so
 * local development shows what it cost.
 */
import type { AiCall, AiUsage } from '#lib/explain/types.ts';
import type { SqlDb, SqlStatement } from './ledger.ts';
import { Problem } from './problem.ts';

export type AiRoute = 'explain' | 'inspect';

export interface AiRunRecord {
	id: string;
	createdAt: number;
	user: string | null;
	route: AiRoute;
	locale: string;
	/** `usage.outcome`, or the error code when no model was called. */
	outcome: string;
	usage: AiUsage | null;
	evidenceItems: number;
	requestId: string | null;
	/** Source files fetched for the explanation (no tokens; part of what the run did). */
	sourceFetches?: number;
	charged?: { kind: string; amount: number } | null;
	/** Why it ended as it did (`ExplainReason`, typed, no secret); null for an accepted run. */
	reason?: string | null;
}

const MAX_MEMORY = 2000;
const memory: AiRunRecord[] = [];

/** This isolate's in-memory runs (the fallback log), newest last. */
export const memoryRuns = (): readonly AiRunRecord[] => memory;

const clip = (text: string | null, max = 300) => (text === null ? null : text.slice(0, max));
/** true/false → 1/0; null or absent → NULL (does not apply). */
const flag = (value: boolean | null | undefined) =>
	value === true ? 1 : value === false ? 0 : null;

export class AiUsageLog {
	readonly #db: SqlDb | null;
	readonly #print: boolean;

	constructor(db: SqlDb | null, { print = false }: { print?: boolean } = {}) {
		this.#db = db;
		this.#print = print;
	}

	/** Records a run and its calls. Never throws: a lost write is logged, and kept in memory. */
	async record(run: AiRunRecord): Promise<void> {
		let stored = false;
		if (this.#db) {
			try {
				await this.#db.batch([
					this.#runRow(run),
					...(run.usage?.calls ?? []).map((c, i) => this.#callRow(run.id, i, c))
				]);
				stored = true;
			} catch (error) {
				console.error(
					'[ai-usage] could not store a run in D1',
					error instanceof Error ? error.message : error
				);
			}
			// Apart from the row: a database without the column (migration 0007) still records it.
			if (stored && run.reason) await this.#setReason(run.id, run.reason);
		}
		if (!stored) {
			memory.push(run);
			if (memory.length > MAX_MEMORY) memory.splice(0, memory.length - MAX_MEMORY);
		}
		if (this.#print || !stored) console.log(JSON.stringify(logLine(run, stored ? 'd1' : 'memory')));
	}

	/** Adds what the caller was charged, once the charge is settled. */
	async setCharged(id: string, charged: { kind: string; amount: number }): Promise<void> {
		const hit = memory.find((r) => r.id === id);
		if (hit) hit.charged = charged;
		if (!this.#db) return;
		try {
			await this.#db
				.prepare('UPDATE ai_runs SET charged_kind = ?, charged_amount = ? WHERE id = ?')
				.bind(charged.kind, charged.amount, id)
				.run();
		} catch (error) {
			console.error(
				'[ai-usage] could not record a charge',
				error instanceof Error ? error.message : error
			);
		}
	}

	async #setReason(id: string, reason: string): Promise<void> {
		try {
			await this.#db!.prepare('UPDATE ai_runs SET reason = ? WHERE id = ?')
				.bind(reason.slice(0, 120), id)
				.run();
		} catch (error) {
			console.error(
				'[ai-usage] could not record a run’s reason (migration 0007 applied?)',
				error instanceof Error ? error.message : error
			);
		}
	}

	#runRow(run: AiRunRecord): SqlStatement {
		const u = run.usage;
		return this.#db!.prepare(
			`INSERT INTO ai_runs (id, created_at, user, route, locale, outcome, turns, prompt_tokens, completion_tokens,
			reasoning_tokens, cached_tokens, cost_usd, unpriced_calls, ms, evidence_items, charged_kind, charged_amount, request_id,
			source_fetches, cache_claims, cache_rendering)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		).bind(
			run.id,
			run.createdAt,
			run.user,
			run.route,
			run.locale,
			run.outcome,
			u?.turns ?? 0,
			u?.promptTokens ?? 0,
			u?.completionTokens ?? 0,
			u?.reasoningTokens ?? 0,
			u?.cachedTokens ?? 0,
			u?.costUsd ?? null,
			u?.unpricedCalls ?? 0,
			u?.ms ?? 0,
			run.evidenceItems,
			run.charged?.kind ?? null,
			run.charged?.amount ?? null,
			run.requestId,
			run.sourceFetches ?? 0,
			flag(u?.cache?.claims),
			flag(u?.cache?.rendering)
		);
	}

	#callRow(runId: string, seq: number, c: AiCall): SqlStatement {
		return this.#db!.prepare(
			`INSERT INTO ai_calls (run_id, seq, step, turn, model, provider, generation_id, prompt_tokens, completion_tokens,
			reasoning_tokens, cached_tokens, cost_usd, ms, ok, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
		).bind(
			runId,
			seq,
			c.step,
			c.turn,
			c.model,
			c.provider ?? '',
			c.generationId ?? null,
			c.promptTokens ?? 0,
			c.completionTokens ?? 0,
			c.reasoningTokens ?? 0,
			c.cachedTokens ?? 0,
			c.costUsd ?? null,
			c.ms ?? 0,
			c.ok ? 1 : 0,
			clip(c.error ?? null)
		);
	}
}

function logLine(run: AiRunRecord, store: string) {
	const u = run.usage;
	return {
		event: 'ai_run',
		store,
		id: run.id,
		route: run.route,
		outcome: run.outcome,
		reason: run.reason ?? null,
		turns: u?.turns ?? 0,
		calls: u?.calls.length ?? 0,
		promptTokens: u?.promptTokens ?? 0,
		completionTokens: u?.completionTokens ?? 0,
		reasoningTokens: u?.reasoningTokens ?? 0,
		cachedTokens: u?.cachedTokens ?? 0,
		costUsd: u?.costUsd ?? null,
		unpricedCalls: u?.unpricedCalls ?? 0,
		ms: u?.ms ?? 0,
		evidenceItems: run.evidenceItems,
		sourceFetches: run.sourceFetches ?? 0,
		cache: u?.cache ?? null,
		readerCalls: u?.calls.filter((c) => c.step === 'reader').length ?? 0,
		models: [...new Set(u?.calls.map((c) => c.model) ?? [])],
		// What each step cost (the plain paragraph's and the supplement's apart), and whether the
		// paragraph and each topic survived the checks (with why not).
		steps: Object.fromEntries(
			[...new Set(u?.calls.map((c) => c.step) ?? [])].map((step) => [
				step,
				(u?.calls ?? []).filter((c) => c.step === step).reduce((n, c) => n + (c.costUsd ?? 0), 0)
			])
		),
		plain: u?.plain ?? null,
		topics: u?.topics ?? null
	};
}

// ---------------------------------------------------------------------------
// The owner's cost report
// ---------------------------------------------------------------------------

export type Group = 'day' | 'model' | 'user';

export interface Totals {
	runs: number;
	accepted: number;
	/** Charged too: the only line is a template, no model line passed. */
	degraded: number;
	/** Not charged, not a failure: the brief already said it all; the model added nothing. */
	nothingToAdd: number;
	unfaithful: number;
	upstream: number;
	other: number;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	/** Sum of provider-reported costs; calls without a reported cost are counted in `unpricedCalls`. */
	costUsd: number;
	unpricedCalls: number;
	/** Source files fetched for explanations (no tokens). */
	sourceFetches: number;
	/** Runs whose claims came from the cache, and runs that wrote them (hit rate = hits ÷ both). */
	claimsHits: number;
	claimsWritten: number;
	/** The same for the locale rendering (English runs have none). */
	renderingHits: number;
	renderingWritten: number;
	/** All AI spend in the period divided by accepted explanations (failures included in the spend). */
	costPerAccepted: number | null;
	/** All AI spend divided by charged explanations (accepted + degraded). */
	costPerCharged: number | null;
}

const TOTALS = `COUNT(*) AS runs,
	SUM(outcome = 'accepted') AS accepted, SUM(outcome = 'degraded') AS degraded,
	SUM(outcome = 'nothing_to_add') AS nothingToAdd,
	SUM(outcome = 'unfaithful') AS unfaithful, SUM(outcome = 'upstream') AS upstream,
	SUM(prompt_tokens) AS promptTokens, SUM(completion_tokens) AS completionTokens,
	SUM(reasoning_tokens) AS reasoningTokens, SUM(cached_tokens) AS cachedTokens,
	SUM(COALESCE(cost_usd, 0)) AS costUsd, SUM(unpriced_calls) AS unpricedCalls,
	SUM(source_fetches) AS sourceFetches,
	SUM(cache_claims = 1) AS claimsHits, SUM(cache_claims = 0) AS claimsWritten,
	SUM(cache_rendering = 1) AS renderingHits, SUM(cache_rendering = 0) AS renderingWritten`;

type Row = Record<string, number | string | null>;

function totalsOf(row: Row | undefined): Totals {
	const n = (key: string) => Number(row?.[key] ?? 0);
	const runs = n('runs');
	const accepted = n('accepted');
	const degraded = n('degraded');
	const nothingToAdd = n('nothingToAdd');
	const unfaithful = n('unfaithful');
	const upstream = n('upstream');
	const costUsd = n('costUsd');
	return {
		runs,
		accepted,
		degraded,
		nothingToAdd,
		unfaithful,
		upstream,
		other: runs - accepted - degraded - nothingToAdd - unfaithful - upstream,
		promptTokens: n('promptTokens'),
		completionTokens: n('completionTokens'),
		reasoningTokens: n('reasoningTokens'),
		cachedTokens: n('cachedTokens'),
		costUsd,
		unpricedCalls: n('unpricedCalls'),
		sourceFetches: n('sourceFetches'),
		claimsHits: n('claimsHits'),
		claimsWritten: n('claimsWritten'),
		renderingHits: n('renderingHits'),
		renderingWritten: n('renderingWritten'),
		costPerAccepted: accepted ? costUsd / accepted : null,
		costPerCharged: accepted + degraded ? costUsd / (accepted + degraded) : null
	};
}

/** Parses `from`/`to` (ISO date/time or Unix ms) and `group`. Default: the last 30 days. */
export function reportRange(
	url: URL,
	now: number
): { from: number; to: number; group: Group | null } {
	const time = (name: string, fallback: number) => {
		const raw = url.searchParams.get(name);
		if (!raw) return fallback;
		const value = /^\d+$/.test(raw) ? Number(raw) : Date.parse(raw);
		if (!Number.isFinite(value)) throw new Problem(400, 'invalid_request', `${name} is not a date`);
		return value;
	};
	// `to` is exclusive; by default it is just past `now`, so a run recorded in
	// this very millisecond is counted (it was not, which made reports miss it).
	const to = time('to', now + 1);
	const from = time('from', to - 30 * 86_400_000);
	const group = url.searchParams.get('group');
	if (group !== null && !['day', 'model', 'user'].includes(group)) {
		throw new Problem(400, 'invalid_request', 'group must be day, model or user');
	}
	return { from, to, group: group as Group | null };
}

/** One step of the loop over the period: `reader` is paid once per function version, then served from D1. */
export interface StepTotals {
	step: string;
	calls: number;
	failedCalls: number;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	costUsd: number;
	unpricedCalls: number;
}

/** The report, with the spend split by step (writer, verifier, reader). */
export async function usageReport(
	db: SqlDb | null,
	range: { from: number; to: number; group: Group | null }
) {
	const report = await reportOf(db, range);
	return { ...report, steps: db ? await stepsOf(db, range) : memorySteps(range) };
}

async function stepsOf(
	db: SqlDb,
	{ from, to }: { from: number; to: number }
): Promise<StepTotals[]> {
	const { results } = await db
		.prepare(
			`SELECT c.step AS step, COUNT(*) AS calls, SUM(c.ok = 0) AS failedCalls,
			SUM(c.prompt_tokens) AS promptTokens, SUM(c.completion_tokens) AS completionTokens,
			SUM(c.reasoning_tokens) AS reasoningTokens, SUM(c.cached_tokens) AS cachedTokens,
			SUM(COALESCE(c.cost_usd, 0)) AS costUsd, SUM(c.cost_usd IS NULL) AS unpricedCalls
			FROM ai_calls c JOIN ai_runs r ON r.id = c.run_id
			WHERE r.created_at >= ? AND r.created_at < ? GROUP BY c.step ORDER BY c.step`
		)
		.bind(from, to)
		.all<Row>();
	return results.map((row) => ({
		step: String(row.step),
		calls: Number(row.calls ?? 0),
		failedCalls: Number(row.failedCalls ?? 0),
		promptTokens: Number(row.promptTokens ?? 0),
		completionTokens: Number(row.completionTokens ?? 0),
		reasoningTokens: Number(row.reasoningTokens ?? 0),
		cachedTokens: Number(row.cachedTokens ?? 0),
		costUsd: Number(row.costUsd ?? 0),
		unpricedCalls: Number(row.unpricedCalls ?? 0)
	}));
}

function memorySteps({ from, to }: { from: number; to: number }): StepTotals[] {
	const by = new Map<string, StepTotals>();
	for (const run of memory.filter((r) => r.createdAt >= from && r.createdAt < to)) {
		for (const c of run.usage?.calls ?? []) {
			const t = by.get(c.step) ?? {
				step: c.step,
				calls: 0,
				failedCalls: 0,
				promptTokens: 0,
				completionTokens: 0,
				reasoningTokens: 0,
				cachedTokens: 0,
				costUsd: 0,
				unpricedCalls: 0
			};
			t.calls++;
			if (!c.ok) t.failedCalls++;
			t.promptTokens += c.promptTokens ?? 0;
			t.completionTokens += c.completionTokens ?? 0;
			t.reasoningTokens += c.reasoningTokens ?? 0;
			t.cachedTokens += c.cachedTokens ?? 0;
			t.costUsd += c.costUsd ?? 0;
			if (c.costUsd === null) t.unpricedCalls++;
			by.set(c.step, t);
		}
	}
	return [...by.values()].sort((a, b) => a.step.localeCompare(b.step));
}

async function reportOf(
	db: SqlDb | null,
	{ from, to, group }: { from: number; to: number; group: Group | null }
) {
	if (!db) return memoryReport({ from, to, group });
	const total = await db
		.prepare(`SELECT ${TOTALS} FROM ai_runs WHERE created_at >= ? AND created_at < ?`)
		.bind(from, to)
		.first<Row>();
	let groups: { key: string | null; totals: Totals }[] = [];
	if (group === 'day' || group === 'user') {
		const key = group === 'day' ? `strftime('%Y-%m-%d', created_at / 1000, 'unixepoch')` : 'user';
		const { results } = await db
			.prepare(
				`SELECT ${key} AS key, ${TOTALS} FROM ai_runs WHERE created_at >= ? AND created_at < ? GROUP BY key ORDER BY key`
			)
			.bind(from, to)
			.all<Row>();
		groups = results.map((row) => ({ key: row.key as string | null, totals: totalsOf(row) }));
	} else if (group === 'model') {
		// Per model the unit is the call: a run may use a writer and a verifier model.
		const { results } = await db
			.prepare(
				`SELECT c.model AS key, COUNT(*) AS calls, COUNT(DISTINCT c.run_id) AS runs, SUM(c.ok = 0) AS failedCalls,
				SUM(c.prompt_tokens) AS promptTokens, SUM(c.completion_tokens) AS completionTokens,
				SUM(c.reasoning_tokens) AS reasoningTokens, SUM(c.cached_tokens) AS cachedTokens,
				SUM(COALESCE(c.cost_usd, 0)) AS costUsd, SUM(c.cost_usd IS NULL) AS unpricedCalls
				FROM ai_calls c JOIN ai_runs r ON r.id = c.run_id
				WHERE r.created_at >= ? AND r.created_at < ? GROUP BY c.model ORDER BY costUsd DESC`
			)
			.bind(from, to)
			.all<Row>();
		return {
			from,
			to,
			group,
			store: 'd1',
			totals: totalsOf(total ?? undefined),
			groups: results.map((row) => ({
				key: row.key,
				calls: Number(row.calls ?? 0),
				runs: Number(row.runs ?? 0),
				failedCalls: Number(row.failedCalls ?? 0),
				promptTokens: Number(row.promptTokens ?? 0),
				completionTokens: Number(row.completionTokens ?? 0),
				reasoningTokens: Number(row.reasoningTokens ?? 0),
				cachedTokens: Number(row.cachedTokens ?? 0),
				costUsd: Number(row.costUsd ?? 0),
				unpricedCalls: Number(row.unpricedCalls ?? 0)
			}))
		};
	}
	return { from, to, group, store: 'd1', totals: totalsOf(total ?? undefined), groups };
}

function memoryReport({ from, to, group }: { from: number; to: number; group: Group | null }) {
	const runs = memory.filter((r) => r.createdAt >= from && r.createdAt < to);
	const sum = (list: AiRunRecord[]): Totals =>
		totalsOf({
			runs: list.length,
			accepted: list.filter((r) => r.outcome === 'accepted').length,
			degraded: list.filter((r) => r.outcome === 'degraded').length,
			nothingToAdd: list.filter((r) => r.outcome === 'nothing_to_add').length,
			unfaithful: list.filter((r) => r.outcome === 'unfaithful').length,
			upstream: list.filter((r) => r.outcome === 'upstream').length,
			promptTokens: list.reduce((s, r) => s + (r.usage?.promptTokens ?? 0), 0),
			completionTokens: list.reduce((s, r) => s + (r.usage?.completionTokens ?? 0), 0),
			reasoningTokens: list.reduce((s, r) => s + (r.usage?.reasoningTokens ?? 0), 0),
			cachedTokens: list.reduce((s, r) => s + (r.usage?.cachedTokens ?? 0), 0),
			costUsd: list.reduce((s, r) => s + (r.usage?.costUsd ?? 0), 0),
			unpricedCalls: list.reduce((s, r) => s + (r.usage?.unpricedCalls ?? 0), 0),
			sourceFetches: list.reduce((s, r) => s + (r.sourceFetches ?? 0), 0),
			claimsHits: list.filter((r) => r.usage?.cache?.claims === true).length,
			claimsWritten: list.filter((r) => r.usage?.cache?.claims === false).length,
			renderingHits: list.filter((r) => r.usage?.cache?.rendering === true).length,
			renderingWritten: list.filter((r) => r.usage?.cache?.rendering === false).length
		});
	const keyOf = (r: AiRunRecord) =>
		group === 'day'
			? new Date(r.createdAt).toISOString().slice(0, 10)
			: group === 'user'
				? r.user
				: (r.usage?.calls[0]?.model ?? null);
	const keys = group ? [...new Set(runs.map(keyOf))] : [];
	return {
		from,
		to,
		group,
		store: 'memory',
		totals: sum(runs),
		groups: keys.map((key) => ({ key, totals: sum(runs.filter((r) => keyOf(r) === key)) }))
	};
}

/** Failures that are ours, not the caller's: the provider, the deadline, a cancelled request. */
const NOT_THE_CALLERS = new Set(['upstream', 'timeout', 'aborted']);

/**
 * Times (Unix ms, oldest first) of `user`'s explanation attempts since
 * `since`, for the abuse limits: all of them, the uncharged failures a caller
 * can cause (not `upstream`, `timeout`, `aborted`: those are ours), and
 * `nothing_to_add`.
 */
export async function recentAttempts(
	db: SqlDb,
	user: string,
	since: number
): Promise<{ all: number[]; failures: number[]; nothingToAdd: number[] }> {
	const { results } = await db
		.prepare(
			`SELECT created_at, outcome, charged_kind FROM ai_runs WHERE user = ? AND created_at > ? ORDER BY created_at`
		)
		.bind(user, since)
		.all<{ created_at: number; outcome: string; charged_kind: string | null }>();
	return {
		all: results.map((r) => r.created_at),
		failures: results
			.filter(
				(r) =>
					r.outcome !== 'accepted' &&
					r.outcome !== 'degraded' &&
					r.outcome !== 'nothing_to_add' &&
					!NOT_THE_CALLERS.has(r.outcome) &&
					(r.charged_kind ?? 'none') === 'none'
			)
			.map((r) => r.created_at),
		nothingToAdd: results.filter((r) => r.outcome === 'nothing_to_add').map((r) => r.created_at)
	};
}
