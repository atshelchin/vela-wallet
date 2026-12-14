/**
 * What Elume charges: the one place these numbers live. One unit, the point;
 * one rule: one request explained = POINTS_PER_REQUEST points.
 *
 * - In the browser, inspecting is free (it runs on the visitor's machine); a
 *   point is spent only when the visitor asks for the AI explanation.
 * - Through the API, every call that returns a report costs the same points,
 *   with or without `explain` (the API caller gets the AI on request at no extra price).
 * - Not charged: a run that fails, an explanation where nothing passes the
 *   checks or nothing is added, a request that cannot be read, and the same
 *   request asked again by the same account within SAME_REQUEST_MS.
 *
 * A plan (sub3 tier, any level ≥ 1) gives PLAN_POINTS per cycle; they expire
 * with the cycle and are spent first. Pack points never expire, but a pack is
 * a plan's top-up: pack points are spendable only while a plan is active
 * (frozen, never forfeited, otherwise). Item keys, names, pack sizes and dollar
 * prices are never here: they are sub3's, read at runtime.
 */

/** Points one request costs (an explanation in the browser, or one API call with a report). */
export const POINTS_PER_REQUEST = 1;

/** Plan points per sub3 allowance cycle (30 days). The owner's number to set. */
export const PLAN_POINTS = 300;

/** The same request asked again by the same account within this window is not charged again. */
export const SAME_REQUEST_MS = 24 * 3_600_000;

/**
 * sub3's guidance is to grant by tier level, never by item key: every level ≥ 1
 * gets PLAN_POINTS (the product sells one tier). 0: no plan points.
 */
export const planPointsFor = (level: number): number => (level >= 1 ? PLAN_POINTS : 0);

/** The single price, as `/api/v1/config` publishes it (dollars are added from sub3's product). */
export const PRICE = {
	unit: 'point',
	perRequest: POINTS_PER_REQUEST,
	planPoints: PLAN_POINTS,
	sameRequestHours: SAME_REQUEST_MS / 3_600_000
} as const;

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

/** Explanation outcomes that spend a point on /api/v1/explain (a template-only line is `degraded`, still a valid explanation). */
export const CHARGED_OUTCOMES: readonly string[] = ['accepted', 'degraded'];

/**
 * Unauthenticated hits on paid endpoints (no token, or a refused one) per IP
 * and minute, counted in each Worker isolate separately: a brake on token
 * guessing and on load from anonymous callers, not a global quota.
 */
export const ANONYMOUS_PER_MINUTE = 30;
