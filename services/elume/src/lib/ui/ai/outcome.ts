/**
 * What the AI block says about a finished run, decided from the answer alone: every outcome
 * has its own line, none is "no block at all". The server's typed `reason` (`ExplainReason`)
 * picks the line; an answer without one (an older server) reads by its status.
 *
 * - `explained`: the lines.
 * - `nothing`: the card and the steps already say it all (a deterministic skip, no topic, or
 *   the writer had nothing new): one quiet line, stays.
 * - `rejected`: lines were written and none passed the check: one line and a retry.
 * - `service`: the AI service refused or failed (after the server's own retries), or ran out
 *   of time: one line and a retry; `region` when it refused for the server's region.
 * - `failed`: any other failure (too large, a malformed answer): the generic line and a retry.
 * - `offline`: no answer from Elume's server at all (status 0).
 * Plans (402), limits (429) and "not configured" have their own lines (not here).
 */
import type { ApiError } from '#lib/account/api.ts';
import type { ExplainResult } from '#lib/account/types.ts';
import { briefOf } from './brief.ts';
import { skipKindOf } from '#lib/explain/skip.ts';

export type Outcome =
	| { kind: 'explained' }
	/**
	 * No supplement line, and why: `said` (the card says everything there is; also a recording's
	 * older `no_topic`), `no_code` (no contract code to read: a plain send, a sign-in),
	 * `no_source` (the called contract's source is not available: `contract` names it),
	 * `nothing_new` (the AI read the code and found nothing beyond the card).
	 */
	| { kind: 'nothing'; why: NothingWhy; contract?: string }
	| { kind: 'rejected' }
	| { kind: 'service'; region: boolean }
	| { kind: 'failed' }
	| { kind: 'offline' };

export type NothingWhy = 'said' | 'no_code' | 'no_source' | 'nothing_new';

/** Why a run has no supplement line, typed (whether or not the plain paragraph is there). */
export function supplementWhy(result: ExplainResult): { why: NothingWhy; contract?: string } {
	const e = result?.explanation as unknown as Record<string, unknown> | undefined;
	const named = (e?.skipContract ?? null) as { name?: unknown; address?: unknown } | null;
	const contract =
		named && (typeof named.name === 'string' || typeof named.address === 'string')
			? String(named.name || named.address)
			: undefined;
	const kind =
		typeof e?.skipKind === 'string'
			? e.skipKind
			: typeof e?.skipped === 'string' && e.skipped
				? skipKindOf(e.skipped)
				: 'nothing_new';
	const why: NothingWhy =
		kind === 'no_code' || kind === 'no_source' || kind === 'nothing_new' ? kind : 'said';
	return { why, ...(why === 'no_source' && contract && { contract }) };
}

/** Reasons that mean the AI service (or the time it had) failed, not the lines. */
const SERVICE =
	/^(?:provider_\w+|model_declined|verifier_no_verdict|deadline|cancelled|not_configured)$/;
/** Reasons that mean lines were written and refused by the checks. */
const REJECTED = /^(?:writer_rejected:.+|verifier_rejected)$/;

/** A finished run's answer: its lines, or which kind of "no line" it is. */
export function outcomeOfResult(result: ExplainResult): Outcome {
	const e = result?.explanation as unknown as Record<string, unknown> | undefined;
	const brief = briefOf(e);
	// The sentence is the explanation: source lines alone are its basis, never shown as one.
	if (brief.plain) return { kind: 'explained' };
	if (typeof e?.unverified === 'string' && e.unverified) return { kind: 'rejected' };
	return { kind: 'nothing', ...supplementWhy(result) };
}

/** A failed request's answer (402, 429 and not_configured are said elsewhere). */
export function outcomeOfError(error: ApiError): Outcome {
	if (error.status === 0) return { kind: 'offline' };
	const reason = typeof error.body?.reason === 'string' ? error.body.reason : '';
	if (REJECTED.test(reason) || (!reason && error.code === 'unfaithful'))
		return { kind: 'rejected' };
	if (SERVICE.test(reason) || (!reason && error.code === 'upstream')) {
		return { kind: 'service', region: reason === 'provider_refused_region' };
	}
	return { kind: 'failed' };
}
