/**
 * The AI explanation (server only): a report's evidence in, a verified
 * plain-language explanation and an exact account of what it cost out. The
 * writing is done by a small agent loop (agent.ts) that cannot finish until
 * the strict validator and an independent verifier accept every statement.
 */
import {
	briefOf,
	cardItemIds,
	evidenceOf,
	gistOf,
	isClassified,
	layerOfItem,
	overviewOf,
	type GistPoint
} from '#lib/explain/evidence.ts';
import { skipOf } from './skip.ts';
import { topicsOf } from './topics.ts';
import { renderLines } from './render.ts';
import { keccak256 } from './source/keccak.ts';
import { entitiesOf } from '#lib/explain/entities.ts';
import { claimsOf } from '#lib/explain/repeats.ts';
import { briefFromOverview, reviewContextOf } from './prompt.ts';
import { briefConditions, briefSaid, overviewSaid } from './brief.ts';
import { sourceContextFor, type SourceOptions } from './source/context.ts';
import { ISOLATE_STORE, MemoryStore, type SourceStore } from './source/store.ts';
import {
	ExplainError,
	type AiCall,
	type AiUsage,
	type EvidenceItem,
	type Explanation,
	type Statement,
	type InspectView,
	type ReportJson
} from '#lib/explain/types.ts';
import { runAgent, type AgentOptions } from './agent.ts';
import { localeTag } from './prompt.ts';
import {
	DEFAULT_MODEL,
	DEFAULT_VERIFIER_MODEL,
	openRouterProvider,
	type ChatProvider
} from './provider.ts';

export { ExplainError };
export { MemoryStore, type SourceStore } from './source/store.ts';
export type { AiCall, AiUsage, ExplainErrorCode } from '#lib/explain/types.ts';
export { DEFAULT_MODEL, openRouterProvider, type ChatProvider } from './provider.ts';

/** The writer model `explain` uses when the environment names none. */
export const DEFAULT_WRITER_MODEL: string = DEFAULT_MODEL;
/** The verifier model `explain` uses when the environment names none (never the writer's). */
export { DEFAULT_VERIFIER_MODEL };

/**
 * The model that reads a called function's source once (request-independent, cached when
 * verified): chosen by measurement (Contract 1), configurable with `ELUME_AI_READER_MODEL`.
 */
export const DEFAULT_READER_MODEL = 'anthropic/claude-sonnet-5.5';

/** The models `explain` actually runs with in this environment (for `/api/v1/config`). */
export function aiModels(env: Omit<AiEnv, 'openrouter_key'>): {
	writer: string;
	verifier: string;
	reader: string;
} {
	return {
		writer: env.ELUME_AI_MODEL?.trim() || DEFAULT_WRITER_MODEL,
		verifier: env.ELUME_AI_VERIFIER_MODEL?.trim() || DEFAULT_VERIFIER_MODEL,
		reader: env.ELUME_AI_READER_MODEL?.trim() || DEFAULT_READER_MODEL
	};
}
export { VERIFIER_SYSTEM, WRITER_SYSTEM } from './prompt.ts';

export interface AiEnv {
	openrouter_key?: string;
	/** Writer model (OpenRouter id); default `DEFAULT_WRITER_MODEL`. */
	ELUME_AI_MODEL?: string;
	/** Verifier model; default `DEFAULT_VERIFIER_MODEL`, another model family than the writer's. */
	ELUME_AI_VERIFIER_MODEL?: string;
	/** Source reader model; default `DEFAULT_READER_MODEL`. */
	ELUME_AI_READER_MODEL?: string;
	/** "off": no source code is fetched for the explanation. */
	ELUME_AI_SOURCE?: string;
}

export interface ExplainResult {
	explanation: Explanation;
	usage: AiUsage;
}

/**
 * Explains `view` in `locale`: `en` or `zh` (Simplified Chinese), the only
 * locales whose verdict filtering is tested. Resolves only with an explanation
 * the loop accepted (`verified: true`). Throws `ExplainError`, with `usage`
 * whenever a model was called: `not_configured` (no key, or the key is
 * refused), `invalid_request` (not a classified report, or another locale),
 * `too_large`, `upstream` (a call failed or was refused), `unfaithful` (no
 * accepted explanation within the turn, token or time bounds).
 */
export function explain(
	view: InspectView | ReportJson,
	locale: string,
	env: AiEnv,
	fetcher?: typeof fetch,
	/**
	 * `store`: where fetched sources and verified readings are kept (a D1-backed one on the
	 * server), and, for a `trusted` report, the claims. `trusted`: the report was produced by
	 * the server's own engine in this request; a report a caller posted is not (its claims
	 * are kept in `claimsStore`, default this call's own, never in `store`).
	 */
	options: { store?: SourceStore; trusted?: boolean; claimsStore?: SourceStore } = {}
): Promise<ExplainResult> {
	const apiKey = env.openrouter_key?.trim();
	if (!apiKey) return Promise.reject(new ExplainError('not_configured', 'no model key is set'));
	const { writer, verifier, reader } = aiModels(env);
	return explainWith(openRouterProvider({ apiKey, fetch: fetcher }), view, locale, {
		writerModel: writer,
		verifierModel: verifier,
		readerModel: reader,
		...(options.store && { store: options.store }),
		...(options.trusted && { trusted: true }),
		...(options.claimsStore && { claimsStore: options.claimsStore }),
		sourceFetch: env.ELUME_AI_SOURCE === 'off' ? null : (fetcher ?? globalThis.fetch)
	});
}

/** The chain's coin as the gist names it (ETH when it names none). */
const nativeOf = (points: GistPoint[]) =>
	points.flatMap((p) => [p.asset, p.counter?.asset]).find((a) => a?.native && a.symbol)?.symbol ??
	'ETH';

/**
 * `explain` with any provider and loop bounds. Any failure ends as an `ExplainError` (an
 * internal one as `unfaithful`), never as an exception that would fail the inspection.
 */
export async function explainWith(
	provider: ChatProvider,
	view: InspectView | ReportJson,
	locale: string,
	options?: Parameters<typeof explainUnguarded>[3]
): Promise<ExplainResult> {
	try {
		return await explainUnguarded(provider, view, locale, options);
	} catch (error) {
		if (error instanceof ExplainError) throw error;
		const what = error instanceof Error ? error.name : 'error';
		throw new ExplainError('unfaithful', `no explanation could be made (internal: ${what})`, {
			cause: error
		});
	}
}

async function explainUnguarded(
	provider: ChatProvider,
	view: InspectView | ReportJson,
	locale: string,
	options: Omit<AgentOptions, 'provider'> & {
		/** How the server fetches the called contracts' sources; null or absent: none. */
		sourceFetch?: typeof fetch | null;
		/** Bounds and cache of that (defaults in source/context.ts). */
		sourceOptions?: Omit<SourceOptions, 'fetch'>;
		/**
		 * The report was produced by the server's own engine in this request (not posted by a
		 * caller): only then are claims read from or written to a shared store (`store`, or
		 * the isolate's). A caller's report is unauthenticated input: its claims are kept in
		 * `claimsStore` only (default: a store of this call alone).
		 */
		trusted?: boolean;
		/** Where an untrusted report's claims are kept: a per-request store, never a shared one. */
		claimsStore?: SourceStore;
	} = {
		writerModel: DEFAULT_MODEL,
		verifierModel: DEFAULT_VERIFIER_MODEL
	}
): Promise<ExplainResult> {
	const tag = localeTag(locale);
	if (!tag) throw new ExplainError('invalid_request', 'only the locales en and zh are supported');
	if (!isClassified(view)) throw new ExplainError('invalid_request', 'no classified report');
	const evidence = evidenceOf(view);
	const gist = gistOf(view, evidence);
	const { sourceFetch, sourceOptions, ...agent } = options;
	const overview = overviewOf(view);
	// Nothing beyond the overview: no model is asked (and no source fetched).
	const skip = skipOf(view, evidence, overview, gist.points);
	if (skip) return skipped(tag, evidence, skip);
	const source = sourceFetch
		? await sourceContextFor(view, {
				store: agent.store ?? ISOLATE_STORE,
				...sourceOptions,
				fetch: sourceFetch
			})
		: null;
	// Provider and explorer answers given after the inspected block are today's: marked so.
	const later = overview?.rows.some((r) => r.answeredAfter) ?? false;
	const hindsight = later ? evidence.filter((e) => TODAYS.test(e.label)).map((e) => e.id) : [];
	const marked = hindsight.length
		? evidence.map((e) =>
				hindsight.includes(e.id)
					? {
							...e,
							text: `${e.text} (answered after the inspected block: today's answer, not as of that state)`
						}
					: e
			)
		: evidence;
	const items = source?.items.length ? [...marked, ...source.items] : marked;
	// A call the core has no reading for, with source read: its effect on the user's assets first.
	const mustSayFunction =
		['CallFunction', 'CallUnknown'].includes(overview?.what?.id ?? '') &&
		!!source?.items.some((s) => s.group === 'source' && s.basis !== 'Inconclusive');
	const native = nativeOf(gist.points);
	// What a line may say at all: the topics the evidence sets (none: nothing to ask the model).
	const topics = topicsOf(view, overview, source, items);
	if (overview && !topics.length) {
		return skipped(tag, evidence, 'no topic: the card says all the evidence supports');
	}
	// "Already shown": the overview's three answers when the report has them, else the brief.
	const fromOverview = overview ? briefFromOverview(overview) : null;
	// One set of claims per report: written and verified once, in English with role tokens,
	// then rendered into each locale. Kept in a shared store (the caller's D1-backed one, else
	// the isolate's) only for a report the server's own engine produced; a caller's report
	// keeps its claims to itself.
	const { trusted, claimsStore, store: shared, ...agentOptions } = agent;
	const store: SourceStore = trusted
		? (claimsStore ?? shared ?? CLAIMS_STORE)
		: (claimsStore ?? new MemoryStore(16, 1024 * 1024));
	const cardEn = fromOverview ? overviewSaid(view, 'en', native) : briefSaid(view, 'en', native);
	const cardItems = fromOverview ? [...cardItemIds(view, evidence)] : [];
	// Exactly what the writer, the verifier and the renderer are given (all but the provider
	// and the stores): the key is a hash of it, so no prompt input can be left out of it.
	const input: Omit<AgentOptions, 'provider' | 'store'> = {
		...agentOptions,
		topics,
		hindsight,
		mustSayFunction,
		...(fromOverview && { cardItems }),
		source,
		gist: gist.points,
		gaps: gist.gaps,
		order: gist.order,
		brief: fromOverview ?? briefOf(view),
		briefSaid: cardEn,
		briefConditions: briefConditions(view, 'en', native)
	};
	const key = claimsKeyOf(items, input);
	// Claims being made now: shared isolate-wide for trusted reports; for a caller's report only
	// within its own claims store (another caller learns nothing, not even that it is asked).
	const inflight = trusted ? INFLIGHT : inflightOf(store);
	const inflightKey = key;
	let claims = await store.get<ExplainResult>(key);
	let claimsHit = !!claims;
	// The same claims being made right now (two locales asked at once): wait for them, within
	// this request's own deadline.
	const making = !claims ? inflight.get(inflightKey) : undefined;
	if (making) {
		claims = await waitFor(making, (agent.deadlineMs ?? (source ? 30_000 : 11_000)) + 2_000);
		claimsHit = true;
	}
	if (!claims) {
		const made = (async () => {
			const result = await runAgent(items, 'en', {
				...input,
				...(shared && { store: shared }),
				provider
			});
			// What the request does with the user's assets or control first, then why it fails or
			// what is unusual (a stable order: the writer's order within each).
			const rankOf = (l: Statement) => {
				const c = claimsOf(l.text, 'en').concepts;
				const does = (['pays', 'grants', 'swaps', 'subscribes', 'revokes', 'holds'] as const).some(
					(k) => c.has(k)
				);
				const fails = c.has('fails') || c.has('likely_before');
				return does && !fails ? 0 : fails ? 1 : 2;
			};
			// Each cite with the layer it sits in, so the UI can open the row.
			const byId = new Map(items.map((i) => [i.id, i]));
			const rows = overview?.rows ?? [];
			result.explanation.lines = result.explanation.lines
				.map((l, i) => ({ l, i, r: rankOf(l) }))
				.sort((a, b) => a.r - b.r || a.i - b.i)
				.map(({ l }) => ({
					...l,
					citedIn: l.cites.flatMap((id) => {
						const item = byId.get(id);
						return item ? [{ id, ...layerOfItem(item, rows) }] : [];
					})
				}));
			// Each topic filled or not, with why.
			if (topics.length) {
				const said = new Set(result.explanation.lines.map((l) => l.topic));
				result.usage.topics = topics.map((t) =>
					said.has(t.id)
						? { id: t.id, filled: true }
						: {
								id: t.id,
								filled: false,
								reason: result.usage.topics?.find((x) => x.id === t.id)?.reason ?? 'failed review'
							}
				);
			}
			// Only a finished, accepted set is kept: never one cut short (time, turns, tokens, an
			// upstream failure) or a degraded template, which everyone would then be shown.
			if (isFinal(result)) await store.put(key, result, CLAIMS_TTL_MS);
			return result;
		})();
		inflight.set(inflightKey, made);
		try {
			claims = await made;
		} finally {
			inflight.delete(inflightKey);
		}
	}
	const base: AiUsage = claimsHit
		? {
				...emptyUsage(claims.usage.outcome),
				...(claims.usage.topics && { topics: claims.usage.topics })
			}
		: claims.usage;
	if (tag === 'en') {
		return {
			explanation: claims.explanation,
			usage: { ...base, cache: { claims: claimsHit, rendering: null } }
		};
	}
	// The rendering into the locale: cached with the claims it renders.
	const renderKey = `${key}:${tag}`;
	let rendered = await store.get<Statement[]>(renderKey);
	const renderHit = !!rendered;
	let renderCalls: AiCall[] = [];
	if (!rendered) {
		const out = await renderLines(
			claims.explanation.lines,
			tag,
			items,
			entitiesOf(gist.points, items),
			provider,
			agent.writerModel,
			10_000,
			// The card's rules hold for the rendered line as for the claim (outcome, whose assets, when).
			{
				...reviewContextOf(gist.points, gist.gaps, items, fromOverview ?? briefOf(view)),
				...(hindsight.length && { hindsight })
			}
		);
		rendered = out.lines;
		renderCalls = out.calls;
		// A rendering with an English fallback line is not the locale's: shown, never kept; nor is
		// one of claims that were not kept.
		if (out.fallbacks === 0 && isFinal(claims)) await store.put(renderKey, rendered, CLAIMS_TTL_MS);
	}
	return {
		explanation: { ...claims.explanation, locale: tag, lines: rendered },
		usage: {
			...renderCalls.reduce((u, c) => withCall(u, c), base),
			cache: { claims: claimsHit, rendering: renderHit }
		}
	};
}

/** The isolate's claims of trusted reports, when the caller names no store: 4 MiB at most. */
const CLAIMS_STORE: SourceStore = new MemoryStore(512, 4 * 1024 * 1024);
/** Claims being made now, by key: a second caller waits instead of making its own. */
const INFLIGHT = new Map<string, Promise<ExplainResult>>();
/** Claims being made now for an untrusted report, per claims store (a request's own). */
const OWN_INFLIGHT = new WeakMap<SourceStore, Map<string, Promise<ExplainResult>>>();
const inflightOf = (store: SourceStore) => {
	let m = OWN_INFLIGHT.get(store);
	if (!m) OWN_INFLIGHT.set(store, (m = new Map()));
	return m;
};

/** The rules that make claims: a change is a new key. */
export const CLAIMS_VERSION = 'claims-v7-exact-inputs';
/** How long kept claims and renderings may be served (the D1 store caps it at 7 days). */
const CLAIMS_TTL_MS = 7 * 24 * 3600_000;

/**
 * The claims key: a hash of exactly what the writer, verifier and renderer are given (every
 * evidence item whole, and every agent option but the provider and the stores). Only a
 * verified reading inside a source section is left out: it is the server's own, made from
 * the source text the items already carry, and present or not depending on the cache.
 */
export function claimsKeyOf(
	items: EvidenceItem[],
	input: Omit<AgentOptions, 'provider' | 'store'>
): string {
	const source = input.source && {
		...input.source,
		// Timings and fetch counts are not prompt inputs.
		ms: 0,
		fetched: 0,
		sections: input.source.sections.map((s) => ({ ...s, reading: null }))
	};
	const parts = { version: CLAIMS_VERSION, items, input: { ...input, source } };
	return `claims:${CLAIMS_VERSION}:${keccak256(JSON.stringify(parts))}`;
}

/** A finished, accepted set of claims: the only kind kept and served to others. */
const isFinal = (r: ExplainResult) =>
	r.usage.outcome === 'accepted' && !r.usage.stopped && !r.explanation.degraded;

/** Another request's claims, within this request's own deadline. */
async function waitFor(made: Promise<ExplainResult>, ms: number): Promise<ExplainResult> {
	const LATE = Symbol('late');
	let timer: ReturnType<typeof setTimeout> | undefined;
	const late = new Promise<typeof LATE>((resolve) => {
		timer = setTimeout(() => resolve(LATE), ms);
	});
	try {
		const got = await Promise.race([made, late]);
		if (got === LATE) {
			throw new ExplainError(
				'upstream',
				'the same explanation, being made, did not finish in time',
				{
					usage: emptyUsage('upstream')
				}
			);
		}
		return got;
	} catch (error) {
		if (error instanceof ExplainError && error.usage?.calls.length === 0) throw error;
		// The other request's failure, without its spending (that is in its own ledger row).
		const code = error instanceof ExplainError ? error.code : 'unfaithful';
		const outcome = code === 'upstream' || code === 'too_large' ? code : 'unfaithful';
		throw new ExplainError(code, error instanceof Error ? error.message : String(error), {
			usage: emptyUsage(outcome)
		});
	} finally {
		clearTimeout(timer);
	}
}

/** A run that called no model (the claims came from the cache). */
const emptyUsage = (outcome: AiUsage['outcome']): AiUsage => ({
	calls: [],
	turns: 0,
	promptTokens: 0,
	completionTokens: 0,
	reasoningTokens: 0,
	cachedTokens: 0,
	costUsd: 0,
	unpricedCalls: 0,
	sourceFetches: 0,
	ms: 0,
	outcome
});

/** The usage with one more call (the rendering) added. */
const withCall = (u: AiUsage, call: AiCall | null): AiUsage =>
	call
		? {
				...u,
				calls: [...u.calls, call],
				promptTokens: u.promptTokens + call.promptTokens,
				completionTokens: u.completionTokens + call.completionTokens,
				reasoningTokens: u.reasoningTokens + call.reasoningTokens,
				cachedTokens: u.cachedTokens + call.cachedTokens,
				costUsd: call.costUsd === null ? u.costUsd : (u.costUsd ?? 0) + call.costUsd,
				unpricedCalls: u.unpricedCalls + (call.costUsd === null ? 1 : 0),
				ms: u.ms + call.ms
			}
		: u;

/** Answers from providers, lists and explorers: given when asked, not as of the inspected block. */
const TODAYS =
	/^Card: (?:goplus|on a block list|on a list|lists|a list differs|transactions|first transaction)$/i;

/** No model asked: an empty explanation, outcome `nothing_to_add`, zero calls and cost. */
function skipped(tag: string, items: EvidenceItem[], why: string): ExplainResult {
	return {
		explanation: {
			locale: tag,
			lines: [],
			more: {
				risks: items.filter((i) => i.group === 'risk').length,
				unknowns: items.filter((i) => i.group === 'undetermined' || i.group === 'limit').length
			},
			verified: true,
			degraded: false,
			turns: 0,
			model: 'none',
			skipped: why
		},
		usage: {
			calls: [],
			turns: 0,
			promptTokens: 0,
			completionTokens: 0,
			reasoningTokens: 0,
			cachedTokens: 0,
			costUsd: 0,
			unpricedCalls: 0,
			sourceFetches: 0,
			ms: 0,
			outcome: 'nothing_to_add'
		}
	};
}
