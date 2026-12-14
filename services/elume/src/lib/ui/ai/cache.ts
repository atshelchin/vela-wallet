/**
 * The explanations made this session, by report and locale (sessionStorage): the result, and
 * whether the visitor asked for it. An explanation with nothing to add that was asked for is said
 * again in one line when the same report comes back (a re-run, Back): never shown as no block at
 * all, which would only take the Explain button away.
 */
import type { ExplainResult } from '#lib/account/types.ts';

export interface CachedExplanation {
	result: ExplainResult;
	asked: boolean;
}

/** What to keep for one explanation (the result as the server sent it, the asking beside it). */
export function cacheEntry(result: ExplainResult, asked: boolean): string {
	return JSON.stringify({ v: 2, result, asked });
}

/** A kept explanation; an entry from before (the bare result) reads as not asked for. */
export function readCacheEntry(raw: string | null): CachedExplanation | null {
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as { v?: unknown; result?: unknown; asked?: unknown };
		if (o && o.v === 2 && o.result && typeof o.result === 'object')
			return { result: o.result as ExplainResult, asked: o.asked === true };
		return o && typeof o === 'object'
			? { result: o as unknown as ExplainResult, asked: false }
			: null;
	} catch {
		return null;
	}
}
