/**
 * Contract 1 (docs/product-plan.md): the evidence an explanation may rest on,
 * and the explanation itself. Pure types, usable in the browser and the Worker.
 */
import type { InspectView, ResultView } from '#lib/core/inspect.ts';

export type { InspectView };

export type BasisKind = 'Verified' | 'Rpc' | 'Claim' | 'Simulated' | 'Inference' | 'Inconclusive';

export type EvidenceGroup =
	| 'request'
	| 'risk'
	| 'effect'
	| 'inference'
	| 'signature'
	| 'simulation'
	| 'contract'
	| 'readable'
	| 'app-data'
	| 'undetermined'
	| 'limit'
	/** A range of a called contract's source code (S1, S2…), fetched by the server: a reading of it is an inference. */
	| 'source';

export interface EvidenceItem {
	/** "E1", "E2", … stable for one report, in report order. */
	id: string;
	group: EvidenceGroup;
	/** Human title of where it sits, e.g. "Simulation", a contract's title. */
	section: string;
	/** Fact label or finding title. */
	label: string;
	/** Fact value or finding detail. */
	text: string;
	basis: BasisKind;
	/** how / rpc / source / on / reason; '' for Inference. */
	basisDetail: string;
}

/** `basis` is the weakest basis among `cites`, computed by the validator, never by the model. */
export interface Statement {
	text: string;
	cites: string[];
	basis: BasisKind;
	/** Rendered by code from the report's gist with the locale's fixed sentence, not by a model. */
	template?: true;
	/** When it cites source code: whose source it reads, and its standing ("as Sourcify serves it, not reproduced here"). */
	source?: string;
	/** The topic it fills (T1 what the call does, T2 why it fails, T3 what the new holder's code can do). */
	topic?: string;
	/** The line with role tokens ({{party}}…), as accepted: what a rendering into another locale starts from. */
	tokens?: string;
	/** The accepted canonical (English) line this one renders, when the locale is not English. */
	canonical?: string;
	/** The rendering into the locale failed its checks: `text` is the canonical English line. */
	fallback?: true;
	/** Each cite with the layer it sits in (Contract 6), and the layer row's key where one matches. */
	citedIn?: {
		id: string;
		layer: string;
		key?: { section: string; title: string; within: string; nth: number | null };
	}[];
}

/**
 * One to three short lines that add to what the screen's ticket already shows:
 * what kind of thing this is and when it takes effect, what the other side can
 * do with it, and the one thing most specific to this request. Every line
 * passed the strict review and the verifier, or is a fixed sentence (`template`).
 */
export interface Explanation {
	locale: string;
	/** 1–3 lines (none: `nothing_to_add`). */
	lines: Statement[];
	/** Why no model was asked: the overview already says all there is (zero calls, zero cost). */
	skipped?: string;
	/** Set by code: the report's risk items, and its undetermined/limit items (the scope aside), the lines do not convey. */
	more: { risks: number; unknowns: number };
	verified: true;
	/** No model line passed: the lines are the gist's (or the request kind's) fixed sentence. */
	degraded: boolean;
	/** Writer turns (at most 2). */
	turns: number;
	/** Provider/model that wrote it. */
	model: string;
}

/** One model call, failed ones included. Token counts and cost as the provider reported them. */
export interface AiCall {
	/** `reader`: the request-independent reading of a called function's source (cached once verified). */
	step: 'writer' | 'verifier' | 'reader' | 'renderer';
	turn: number;
	model: string;
	/** The upstream provider OpenRouter routed to, '' when unknown. */
	provider: string;
	generationId: string | null;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	/** As reported by the provider; null when it reported none (never estimated). */
	costUsd: number | null;
	ms: number;
	ok: boolean;
	error: string | null;
}

export interface AiUsage {
	calls: AiCall[];
	turns: number;
	promptTokens: number;
	completionTokens: number;
	reasoningTokens: number;
	cachedTokens: number;
	/** Sum of the costs the provider reported; null if it reported none. */
	costUsd: number | null;
	/** Calls whose cost the provider did not report (failed calls, mostly): costUsd leaves them out. */
	unpricedCalls: number;
	/** Source fetches the server made for this run (cache hits not counted): the channel's chain id and address only. */
	sourceFetches?: number;
	/** The topics the evidence set, and whether each was filled (`reason` when not: "not supported by the source", "failed review"). */
	topics?: { id: string; filled: boolean; reason?: string }[];
	/**
	 * Whether the canonical claims, and their rendering into the locale, came from the cache (no
	 * model call for them). For the server's usage ledger only: never in a response to a caller
	 * (a hit says someone else explained this exact request).
	 */
	cache?: { claims: boolean; rendering: boolean | null };
	/** Why the loop stopped before it finished normally (its lines are partial): never cached. */
	stopped?: 'time' | 'turns' | 'tokens' | 'upstream';
	ms: number;
	/** `degraded`: shown and charged, but put together from what was verified (see Explanation). */
	/** `nothing_to_add`: the brief on screen already says it all; no line, not charged. */
	outcome: 'accepted' | 'degraded' | 'nothing_to_add' | 'unfaithful' | 'upstream' | 'too_large';
}

/** A value as it looks after a JSON round trip: no methods, bigint possibly as a decimal string. */
export type Plain<T> = T extends bigint
	? bigint | string
	: T extends readonly (infer U)[]
		? Plain<U>[]
		: T extends object
			? { [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: Plain<T[K]> }
			: T;

/** The core's `ViewModel.result` as plain JSON (`{kind:'Classified', value: Report}` etc.). */
export type ReportJson = Plain<ResultView>;

export type ExplainErrorCode =
	'not_configured' | 'upstream' | 'unfaithful' | 'too_large' | 'invalid_request';

/**
 * Why there is no explanation. Defined here (not in the server module) because
 * `validate`, which runs in the browser too, throws it; `$lib/server/ai`
 * re-exports it.
 */
export class ExplainError extends Error {
	readonly code: ExplainErrorCode;
	/** What the failed run spent, when it called a model at all: failed runs cost money too. */
	usage?: AiUsage;

	constructor(
		code: ExplainErrorCode,
		message: string = code,
		options?: { cause?: unknown; usage?: AiUsage }
	) {
		super(message, options);
		this.name = 'ExplainError';
		this.code = code;
		this.usage = options?.usage;
	}
}
