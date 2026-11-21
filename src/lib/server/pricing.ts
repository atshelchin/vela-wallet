/**
 * What the API costs and what a subscription includes: the one place these
 * numbers live. Item keys, names and dollar prices are never here: they are
 * read from sub3 (`GET /v1/products/<handle>/<key>`) at runtime.
 */

/** Meters: what a run consumes. An inspection with an explanation uses both. */
export type Meter = 'inspect' | 'explain';
export const METERS: readonly Meter[] = ['inspect', 'explain'];

/** Price of each meter in credits (one pack credit = one unit). */
export const PRICE: Readonly<Record<Meter, number>> = { inspect: 1, explain: 2 };

/** The prices as `/api/v1/config` publishes them. */
export const PRICES = {
	inspect: PRICE.inspect,
	explain: PRICE.explain,
	inspectExplain: PRICE.inspect + PRICE.explain
} as const;

/**
 * Per 30-day allowance cycle (sub3's `cycle.id`), for a member with an
 * active tier. sub3's guidance is to grant by tier level, never by item key;
 * every level ≥ 1 gets this allowance (the product is expected to sell one
 * tier). Counted in runs, not credits.
 */
export const ALLOWANCE: Readonly<Record<Meter, number>> = { inspect: 1000, explain: 300 };

export const allowanceFor = (level: number): Readonly<Record<Meter, number>> | null =>
	level >= 1 ? ALLOWANCE : null;

/** The identity every call has when billing is off (local development only). */
export const DEV_USER = '0x000000000000000000000000000000000000d3e7';

/** Abuse limits per user, over a rolling hour (429 with Retry-After beyond them). */
export const AI_LIMITS = {
	/** Explanation attempts (inspect with explain, or explain), charged or not. */
	explainsPerHour: 60,
	/**
	 * Uncharged failures the caller can cause (`unfaithful`, `too_large`): they
	 * cost us and not the caller. A provider failure (`upstream`) is not counted
	 * here: it is ours, and counts only toward `explainsPerHour`.
	 */
	failuresPerHour: 10,
	/** `nothing_to_add` (not charged, not a failure): capped so it cannot be looped for free. */
	nothingToAddPerHour: 30,
	/**
	 * One explanation at a time per user, held only while the explanation runs
	 * (not the inspection before it); a lock older than this is taken over. It
	 * outlasts the 40 s backstop plus the charge, so it is never taken from a
	 * live run.
	 */
	lockMs: 60_000
} as const;

/**
 * The server's bound on one explanation's model calls and source fetches. The
 * AI loop keeps its own, shorter deadline (30 s): an explanation usually takes
 * about 7 s, up to about 20 s the first time a function's source is read (p95
 * 17.5 s measured). This backstop aborts whatever is still running.
 */
export const EXPLAIN_DEADLINE_MS = 40_000;

/** Explanation outcomes the caller pays for (a template-only line is `degraded`, still a valid explanation). */
export const CHARGED_OUTCOMES: readonly string[] = ['accepted', 'degraded'];

/**
 * Unauthenticated hits on paid endpoints (no token, or a refused one) per IP
 * and minute, counted in each Worker isolate separately: a brake on token
 * guessing and on load from anonymous callers, not a global quota.
 */
export const ANONYMOUS_PER_MINUTE = 30;
