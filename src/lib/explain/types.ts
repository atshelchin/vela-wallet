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
	/**
	 * The verifier found the line's cited source contradicting the card's interpretation (never a
	 * fact or a test run's row): the card's words, shown beside the line, never a silent pick.
	 */
	conflict?: { card: string };
	citedIn?: {
		id: string;
		layer: string;
		key?: { section: string; title: string; within: string; nth: number | null };
	}[];
}

/** The plain paragraph: the text, the facts and relations it rests on, the one gloss it uses. */
export interface PlainParagraph {
	text: string;
	/** The fact-sheet ids (P1, P2…) its claims rest on. */
	facts: string[];
	/** The relations it states (`order`, `same_party`, …), each licensed by typed evidence. */
	relations: string[];
	/** The glossary term it glosses, at most one. */
	gloss: string | null;
	/** Graded as an interpretation of the card (推断 / Inference), never a fact. */
	basis: 'Inference';
	/**
	 * What the sentence rests on, for the "Basis" view: each a card row, a simulated change, or a
	 * verified source reading (`line`: its index in `Explanation.lines`, in the page's language),
	 * with the evidence ids that open the step holding it.
	 */
	/**
	 * The first sentence, when a second was appended to it from the source readings (progressive:
	 * the first is shown as soon as it passed the checks; `text` starts with it, never rewritten).
	 */
	first?: string;
	support?: {
		kind: 'card' | 'simulation' | 'source';
		cites: string[];
		/** Source rows: the verified reading (`lines[line]`). */
		line?: number;
		/** Card and simulation rows: which of the card's answers (call k of a batch: k). */
		answer?: 'what' | 'now' | 'later' | number;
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
	/**
	 * What the skip says (`skipKindOf(skipped)`): the card says everything there is (`said`), no
	 * contract code to read (`no_code`), the called contract's source is not available
	 * (`no_source`, naming it in `skipContract`), or a recording's older reason (`no_topic`).
	 * It is about the supplement lines only: the plain paragraph is made either way.
	 */
	skipKind?: 'said' | 'no_code' | 'no_source' | 'no_topic';
	/** `no_source`: the contract whose source is not available. */
	skipContract?: { address: string; name: string };
	/**
	 * The plain paragraph ("In plain words"): one or two sentences saying in everyday words what
	 * signing this does, every claim supported by the card's typed facts (`plainFacts`), checked
	 * by code and by the verifier; absent when it failed a check (fail closed).
	 */
	plain?: PlainParagraph;
	/**
	 * No line, although the model wrote some: none passed the checks (the reason, typed). Shown as
	 * "nothing passed verification" with a retry, never as "nothing to add"; not charged.
	 */
	unverified?: ExplainReason;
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
	/** `plain` / `plain_check`: the plain paragraph's writer and its support check. */
	step: 'writer' | 'verifier' | 'reader' | 'renderer' | 'plain' | 'plain_check';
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
	/** The plain paragraph: made (`kept`) or dropped by a check (`reason`: the rule), or not asked. */
	plain?: {
		kept: boolean;
		reason?: string;
		draft?: string;
		/** Progressive: why no second sentence was appended. */
		second?: { reason: string; draft: string };
		/** Progressive: why the card-only first sentence was dropped. */
		firstDropped?: { reason: string; draft: string; tried?: { draft: string; refused: string }[] };
		/** Each draft refused on the way (the last attempt's sentence), with its first reason. */
		tried?: { draft: string; refused: string }[];
	};
	/** The topics the evidence set, and whether each was filled (`reason` when not: "not supported by the source", "failed review"). */
	topics?: { id: string; filled: boolean; reason?: string }[];
	/**
	 * Whether the canonical claims, and their rendering into the locale, came from the cache (no
	 * model call for them). For the server's usage ledger only: never in a response to a caller
	 * (a hit says someone else explained this exact request).
	 */
	cache?: { claims: boolean; rendering: boolean | null };
	/** Why the loop stopped before it finished normally (its lines are partial): never cached. */
	stopped?: 'time' | 'turns' | 'tokens' | 'upstream' | 'budget';
	ms: number;
	/** Why the run ended as it did, typed and free of secrets (`ExplainReason`); absent on success. */
	reason?: ExplainReason;
	/** `degraded`: shown and charged, but put together from what was verified (see Explanation). */
	/**
	 * `nothing_to_add`: neither a plain paragraph nor a supplement line survived the checks (or
	 * none was needed): not charged. Any other success (`accepted`, `degraded`) produced one.
	 * This is the one value the charge path reads (`handlers.ts`, `NOTHING_TO_ADD`).
	 */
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
 * Why an explanation failed or has no line, as a stable, non-secret code (API error bodies, the
 * usage record, the log, the UI's wording). Provider reasons come from the HTTP answer, never
 * from its text beyond classifying it:
 * - `provider_refused_region`: the provider refused the model for the caller's region (403);
 * - `provider_refused`: another refusal of the request (403: moderation, policy);
 * - `provider_rate_limited`: the provider's own limit (429);
 * - `provider_error`: any other failed answer (5xx, a malformed body);
 * - `provider_timeout`: one call went unanswered within its own timeout;
 * - `provider_unreachable`: the provider could not be reached;
 * - `provider_key_refused`: the key was refused (401);
 * - `model_declined`: the model or a filter declined to answer;
 * - `verifier_no_verdict`: the verifier answered, but with no usable verdict;
 * - `writer_rejected:<rule>`: every line the writer wrote broke a review rule (the first);
 * - `verifier_rejected`: the lines passed the rules, the verifier found them not entailed;
 * - `deadline`: the run's own deadline (or the server's backstop) ended it;
 * - `cancelled`: the caller went away;
 * - `deterministic_skip` / `no_topic` / `nothing_new`: no line, and none was needed (a success);
 * - `too_large`, `invalid_request`, `not_configured`, `internal`.
 */
export type ExplainReason =
	| 'provider_refused_region'
	| 'provider_refused'
	| 'provider_rate_limited'
	| 'provider_error'
	| 'provider_timeout'
	| 'provider_unreachable'
	| 'provider_key_refused'
	| 'model_declined'
	| 'verifier_no_verdict'
	| `writer_rejected:${string}`
	| 'verifier_rejected'
	| 'deadline'
	| 'cancelled'
	| 'deterministic_skip'
	| 'no_topic'
	| 'nothing_new'
	| 'too_large'
	| 'invalid_request'
	| 'not_configured'
	| 'internal';

/** The reason a code implies when nothing more specific is known. */
export const reasonOfCode = (code: ExplainErrorCode): ExplainReason =>
	code === 'upstream' ? 'provider_error' : code === 'unfaithful' ? 'internal' : code;

/**
 * Why there is no explanation. Defined here (not in the server module) because
 * `validate`, which runs in the browser too, throws it; `$lib/server/ai`
 * re-exports it.
 */
export class ExplainError extends Error {
	readonly code: ExplainErrorCode;
	/** Why, typed (`ExplainReason`): what the API, the usage record and the UI say. */
	readonly reason: ExplainReason;
	/** What the failed run spent, when it called a model at all: failed runs cost money too. */
	usage?: AiUsage;

	constructor(
		code: ExplainErrorCode,
		message: string = code,
		options?: { cause?: unknown; usage?: AiUsage; reason?: ExplainReason }
	) {
		super(message, options);
		this.name = 'ExplainError';
		this.code = code;
		this.reason = options?.reason ?? options?.usage?.reason ?? reasonOfCode(code);
		this.usage = options?.usage && { ...options.usage, reason: this.reason };
	}
}
