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
import { certainSkipOf, noSourceWhy, skipKindOf, type CertainSkip } from './skip.ts';
import { topicCallOf, topicKey, topicsOf, worthReading } from './topics.ts';
import {
	plainInputOf,
	plainParagraph,
	PLAIN_VERSION,
	type PlainResult,
	type SourceReading
} from './plain.ts';
import { renderLines } from './render.ts';
import { budgeted, RunBudget, RUN_BUDGET_USD, unpricedModels } from './budget.ts';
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
	type PlainParagraph,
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
import { byLang, CANONICAL, EXPLAIN_KEYS, type ExplainKey } from '#lib/explain/lang.ts';
import { AI_TABLE_KEYS } from '#lib/locale/registry.ts';

export { ExplainError };
export { MemoryStore, type SourceStore } from './source/store.ts';
export type { AiCall, AiUsage, ExplainErrorCode } from '#lib/explain/types.ts';
export { DEFAULT_MODEL, openRouterProvider, type ChatProvider } from './provider.ts';

/**
 * The plain paragraph's writer when the environment names none: a stronger model than the lines'
 * (it writes one sentence a professional must accept), cheap enough for the price (round 2).
 */
export const DEFAULT_PLAIN_MODEL = 'anthropic/claude-haiku-5.5';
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
	/** "off": no plain paragraph ("In plain words"), only the supplement lines. */
	ELUME_AI_PLAIN?: string;
	/** The plain paragraph's writer model; default `DEFAULT_PLAIN_MODEL`. */
	ELUME_AI_PLAIN_MODEL?: string;
	/** The plain paragraph's support check model; default the verifier's. */
	ELUME_AI_PLAIN_CHECK_MODEL?: string;
	/** The most one explanation may spend, in dollars (budget.ts); default `RUN_BUDGET_USD`. */
	ELUME_AI_RUN_BUDGET_USD?: string;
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
	options: {
		store?: SourceStore;
		trusted?: boolean;
		claimsStore?: SourceStore;
		/** An `eth_call` through the server's RPC (where a fallback hands a call on); absent: not read. */
		rpc?: SourceOptions['rpc'];
		/** The first sentence, as soon as it passed the checks (a second may follow). */
		onFirst?: (first: PlainParagraph) => void | Promise<void>;
		/** Also a locale written but not shown yet (registry `aiTables`): the showcase scripts only. */
		unshown?: boolean;
	} = {}
): Promise<ExplainResult> {
	const apiKey = env.openrouter_key?.trim();
	if (!apiKey) return Promise.reject(new ExplainError('not_configured', 'no model key is set'));
	// Every model this environment can call has a price, or nothing runs: an unpriced call has
	// no ceiling (budget.ts). Said plainly, before any call.
	const unpriced = unpricedModels(configuredModels(env));
	if (unpriced.length)
		return Promise.reject(
			new ExplainError(
				'not_configured',
				`no price for ${unpriced.join(', ')} in MODEL_PRICES (budget.ts): explanations do not run`
			)
		);
	const { writer, verifier, reader } = aiModels(env);
	return explainWith(openRouterProvider({ apiKey, fetch: fetcher }), view, locale, {
		writerModel: writer,
		verifierModel: verifier,
		readerModel: reader,
		...(options.store && { store: options.store }),
		...(options.trusted && { trusted: true }),
		...(options.claimsStore && { claimsStore: options.claimsStore }),
		...(options.rpc && { sourceOptions: { rpc: options.rpc } }),
		...(options.onFirst && { onFirst: options.onFirst }),
		...(options.unshown && { unshown: true }),
		sourceFetch: env.ELUME_AI_SOURCE === 'off' ? null : (fetcher ?? globalThis.fetch),
		plain: env.ELUME_AI_PLAIN !== 'off',
		plainModel: env.ELUME_AI_PLAIN_MODEL?.trim() || DEFAULT_PLAIN_MODEL,
		plainCheckModel: env.ELUME_AI_PLAIN_CHECK_MODEL?.trim() || verifier,
		// The ceiling, in dollars: every model above has a price (checked first).
		budget: new RunBudget(runBudgetOf(env))
	});
}

const plainModelOf = (env: AiEnv) => env.ELUME_AI_PLAIN_MODEL?.trim() || DEFAULT_PLAIN_MODEL;

/**
 * Every model an explanation in this environment can call: the writer, the verifier, the source
 * reader and its fallback (the verifier's model, when the reader does not fit the budget), the
 * sentence's writer and its support check. Each must have a price (budget.ts `MODEL_PRICES`).
 */
export function configuredModels(env: Omit<AiEnv, 'openrouter_key'>): string[] {
	const { writer, verifier, reader } = aiModels(env);
	return [
		...new Set([
			writer,
			verifier,
			reader,
			plainModelOf(env as AiEnv),
			env.ELUME_AI_PLAIN_CHECK_MODEL?.trim() || verifier
		])
	];
}

/** The ceiling per run (dollars): `ELUME_AI_RUN_BUDGET_USD`, else `RUN_BUDGET_USD`. */
export function runBudgetOf(env: Pick<AiEnv, 'ELUME_AI_RUN_BUDGET_USD'>): number {
	const n = Number(env.ELUME_AI_RUN_BUDGET_USD);
	return Number.isFinite(n) && n > 0 ? n : RUN_BUDGET_USD;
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
			cause: error,
			reason: 'internal'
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
		/**
		 * Also write the plain paragraph ("In plain words"), for every classified request, in
		 * parallel with the supplement lines (the server's `explain` sets it; tests opt in).
		 */
		plain?: boolean;
		/** The plain paragraph's writer (default: the writer's model) and its support check (the verifier's). */
		plainModel?: string;
		plainCheckModel?: string;
		/** Called once with the first sentence, as soon as it passed the checks (progressive). */
		onFirst?: (first: PlainParagraph) => void | Promise<void>;
		/**
		 * The run's spending ceiling (budget.ts), enforced before every call; absent: none (the
		 * tests' fake providers). `explain` always gives one.
		 */
		budget?: RunBudget;
		/** Also a locale whose tables are written but not shown yet (registry `aiTables`): scripts only. */
		unshown?: boolean;
	} = {
		writerModel: DEFAULT_MODEL,
		verifierModel: DEFAULT_VERIFIER_MODEL
	}
): Promise<ExplainResult> {
	// A locale shown (EXPLAIN_KEYS); with `unshown`, also one whose tables are written but not yet
	// shown (the scripts' measurement and recording of a locale before `explains: true`).
	const tag = localeTag(locale, options.unshown ? AI_TABLE_KEYS : EXPLAIN_KEYS);
	if (!tag)
		throw new ExplainError(
			'invalid_request',
			`only the locales ${EXPLAIN_KEYS.join(', ')} are supported`
		);
	if (!isClassified(view)) throw new ExplainError('invalid_request', 'no classified report');
	const {
		plain: withPlain,
		plainModel,
		plainCheckModel,
		onFirst,
		unshown: _unshown,
		...rest
	} = options;
	void _unshown;
	const budget = options.budget;
	// Every call through the run's budget: the first sentence in a lane of its own.
	const other = budget ? budgeted(provider, budget, 'other') : provider;
	const firstLane = budget ? budgeted(provider, budget, 'first') : provider;
	if (!withPlain) {
		budget?.releaseFirst();
		return supplementOf(other, view, tag, rest);
	}
	// The plain paragraph and the supplement lines, in parallel: one run, one answer.
	const { trusted, claimsStore, store: shared } = rest;
	const plainStore: SourceStore = trusted
		? (claimsStore ?? shared ?? CLAIMS_STORE)
		: (claimsStore ?? new MemoryStore(16, 1024 * 1024));
	// Progressive: the first sentence is written from the card alone, in parallel with the source
	// reading, and is the answer as soon as it passes the checks (`onFirst`); when the verified
	// readings arrive and add something, a second sentence is appended to it (never rewriting
	// it), within the two-sentence ceiling. No first sentence: one written with the readings.
	const linesP = supplementOf(other, view, tag, rest);
	linesP.catch(() => {});
	const po = {
		writerModel: plainModel ?? rest.writerModel,
		verifierModel: plainCheckModel ?? rest.verifierModel,
		...(rest.sleep && { sleep: rest.sleep })
	};
	const firstP = plainOf(firstLane, view, tag, plainStore, po)
		.finally(() => budget?.releaseFirst())
		.then(async (first) => {
			if (first.plain && onFirst) await onFirst(first.plain);
			return first;
		});
	const plainP = (async (): Promise<PlainResult> => {
		let waited: ReturnType<typeof setTimeout> | undefined;
		const readings = await Promise.race([
			linesP.then(
				(r) => readingsOf(r),
				() => []
			),
			new Promise<SourceReading[]>((resolve) => {
				waited = setTimeout(() => resolve([]), READINGS_WAIT_MS);
			})
		]).finally(() => clearTimeout(waited));
		const first = await firstP;
		if (!readings.length) return first;
		if (!first.plain) {
			let whole = await plainOf(other, view, tag, plainStore, po, readings);
			// One sentence from it all: the readings may still add a second (Bybit zh, round 7).
			if (whole.plain && sentenceCount(whole.plain.text) < 2) {
				const second = await plainOf(other, view, tag, plainStore, po, readings, whole.plain.text);
				if (second.plain)
					whole = {
						...second,
						calls: [...whole.calls, ...second.calls],
						plain: {
							...second.plain,
							support: [...(whole.plain.support ?? []), ...(second.plain.support ?? [])]
						}
					};
				else
					whole = {
						...whole,
						calls: [...whole.calls, ...second.calls],
						second: { reason: second.reason ?? '', draft: second.draft ?? '' }
					};
			}
			return {
				...whole,
				calls: [...first.calls, ...whole.calls],
				// For the ledger: why the card-only first sentence was not kept.
				firstDropped: {
					reason: first.reason ?? '',
					draft: first.draft ?? '',
					...(first.tried && { tried: first.tried })
				}
			};
		}
		// Two sentences already (what stays, a failing run): the ceiling; it ends with the first.
		if (sentenceCount(first.plain.text) >= 2) return first;
		const second = await plainOf(other, view, tag, plainStore, po, readings, first.plain.text);
		const calls = [...first.calls, ...second.calls];
		if (!second.plain)
			return {
				...first,
				calls,
				second: { reason: second.reason ?? '', draft: second.draft ?? '' }
			};
		const rows = [...(first.plain.support ?? []), ...(second.plain.support ?? [])];
		const seen = new Set<string>();
		const support = rows.filter((r) => {
			const k = `${r.kind}:${r.line ?? ''}:${r.answer ?? r.cites.join(',')}`;
			return !seen.has(k) && !!seen.add(k);
		});
		return {
			plain: {
				...second.plain,
				facts: [...new Set([...first.plain.facts, ...second.plain.facts])],
				relations: [...new Set([...first.plain.relations, ...second.plain.relations])],
				gloss: first.plain.gloss ?? second.plain.gloss,
				...(support.length && { support })
			},
			calls,
			...(second.draft && { draft: second.draft })
		};
	})();
	const [lines, plain] = await Promise.allSettled([linesP, plainP]);
	const p: PlainResult =
		plain.status === 'fulfilled' ? plain.value : { plain: null, calls: [], reason: 'internal' };
	// For the server's ledger (never a response): kept or not, why, and the last draft written.
	const usageOfPlain = {
		kept: !!p.plain,
		...(p.reason && !p.plain && { reason: p.reason }),
		...(p.draft && { draft: p.draft }),
		// For the ledger: why no second sentence was appended (none to add, a restatement, a check).
		...(p.second && { second: p.second }),
		...(p.firstDropped && { firstDropped: p.firstDropped }),
		...(p.tried && { tried: p.tried })
	};
	if (lines.status === 'rejected') {
		const error = lines.reason;
		if (!p.plain || !(error instanceof ExplainError)) {
			// Nothing produced: the supplement's failure stands, with the paragraph's spending in it.
			if (error instanceof ExplainError && error.usage)
				error.usage = {
					...p.calls.reduce((u, c) => withCall(u, c), error.usage),
					plain: usageOfPlain
				};
			throw error;
		}
		// The sentence survived: that is the answer (the supplement's failure recorded with it).
		const base = error.usage ?? emptyUsage('accepted');
		return {
			explanation: {
				locale: tag,
				lines: [],
				more: { risks: 0, unknowns: 0 },
				verified: true,
				degraded: false,
				turns: 0,
				model: plainModel ?? rest.writerModel,
				plain: p.plain
			},
			usage: {
				...p.calls.reduce((u, c) => withCall(u, c), base),
				outcome: 'accepted',
				reason: error.reason,
				plain: usageOfPlain
			}
		};
	}
	const r = lines.value;
	// One value says whether the run produced anything (the charge path reads it): the sentence is
	// the explanation, so it is produced only when the sentence survived the checks (the source
	// lines are its input and its basis, never shown alone). Else `nothing_to_add`, not charged.
	const usage = { ...p.calls.reduce((u, c) => withCall(u, c), r.usage), plain: usageOfPlain };
	if (!p.plain)
		return {
			explanation: {
				...r.explanation,
				...(p.draft && {
					unverified: `writer_rejected:${(p.reason ?? 'plain').split(':')[0]}` as const
				})
			},
			usage: {
				...usage,
				outcome: 'nothing_to_add',
				reason: p.draft ? 'verifier_rejected' : 'nothing_new'
			}
		};
	return {
		explanation: { ...r.explanation, plain: p.plain, model: plainModel ?? rest.writerModel },
		usage: { ...usage, outcome: 'accepted' }
	};
}

/** Sentences in a paragraph (。！？ in Chinese; ". " and the end in English). */
const sentenceCount = (text: string) =>
	text
		.trim()
		.split(/(?<=[。！？])|(?<=[.!?])\s+(?=[A-Z0-9"“])/u)
		.filter((x) => x.trim()).length;

/** How long the second sentence waits for the verified source readings (the server's backstop is 40 s). */
const READINGS_WAIT_MS = 20_000;

/** The supplement's accepted lines as readings for the sentence (English, with cites). */
const readingsOf = (r: ExplainResult): SourceReading[] =>
	r.explanation.lines.flatMap((l, line) =>
		l.template
			? []
			: [
					{
						text: l.canonical ?? l.text,
						cites: l.cites,
						line,
						source: l.source ?? ''
					}
				]
	);

/** The plain paragraph, cached by what it depends on (the sheet, the card, the locale, the models). */
async function plainOf(
	provider: ChatProvider,
	view: InspectView | ReportJson,
	tag: ExplainKey,
	store: SourceStore,
	o: { writerModel: string; verifierModel: string; sleep?: (ms: number) => Promise<void> },
	readings: SourceReading[] = [],
	after: string | null = null
): Promise<PlainResult> {
	const input = plainInputOf(view, tag, readings);
	if (!input) return { plain: null, calls: [], reason: 'no card to say' };
	const key = `plain:${PLAIN_VERSION}:${keccak256(
		JSON.stringify({
			v: PLAIN_VERSION,
			tag,
			text: input.text,
			after,
			w: o.writerModel,
			c: o.verifierModel
		})
	)}`;
	const kept = await store.get<NonNullable<PlainResult['plain']>>(key);
	if (kept) return { plain: kept, calls: [] };
	const made = await plainParagraph(view, tag, provider, o, readings, after);
	if (made.plain) await store.put(key, made.plain, CLAIMS_TTL_MS);
	return made;
}

/** The supplement lines (1–3, each adding what the card does not say), or why there are none. */
async function supplementOf(
	provider: ChatProvider,
	view: InspectView | ReportJson,
	tag: ExplainKey,
	options: Omit<AgentOptions, 'provider'> & {
		sourceFetch?: typeof fetch | null;
		sourceOptions?: Omit<SourceOptions, 'fetch'>;
		trusted?: boolean;
		claimsStore?: SourceStore;
	}
): Promise<ExplainResult> {
	const evidence = evidenceOf(view);
	const gist = gistOf(view, evidence);
	const { sourceFetch, sourceOptions, ...agent } = options;
	const overview = overviewOf(view);
	/** The reader is not the one acting: no line may say "you" (fail closed, below). */
	const observer = perspectiveOf(view) === 'Observer';
	// Nothing for a line to add, decided from the report alone, before any fetch: exactly what
	// the browser decides from the same report (`certainSkipOf`).
	const certain = certainSkipOf(view);
	if (certain) return skipped(tag, evidence, certain);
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
	// What can be asked, then what is worth a reading (topics.ts `worthReading`).
	const topics = worthReading(topicsOf(view, overview, source, items));
	if (overview && !topics.length) {
		// Read, and no line can be about anything: the called code's source was not to be had
		// (named), or what was read gives no line a topic (the AI read it and has nothing to add).
		const missing = source?.sections.find(
			(sec) => sec.error && (sec.role ?? 'called') !== 'verifying'
		);
		if (missing && !source?.sections.some((sec) => sec.slice?.called)) {
			const name = missing.name || missing.via || missing.address;
			return skipped(tag, evidence, {
				why: noSourceWhy(name),
				reason: 'no_topic',
				kind: 'no_source',
				contract: { address: missing.via ?? missing.address, name: missing.name }
			});
		}
		return nothingNew(tag, evidence, source?.fetched ?? 0);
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
		...(observer && { observer: true }),
		topics,
		hindsight,
		mustSayFunction,
		...(fromOverview && { cardItems }),
		...(overview && {
			cardGrades: Object.fromEntries(
				(['what', 'now', 'later'] as const).flatMap((k) =>
					overview[k]?.grade ? [[k, String(overview[k]!.grade)]] : []
				)
			)
		}),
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
				.sort(
					// A batch reads in the order of its calls ("Call 1: …" before "Call 2: …").
					(a, b) =>
						(topicCallOf(a.l.topic) ?? 0) - (topicCallOf(b.l.topic) ?? 0) || a.r - b.r || a.i - b.i
				)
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
					said.has(topicKey(t))
						? { id: topicKey(t), filled: true }
						: {
								id: topicKey(t),
								filled: false,
								reason:
									result.usage.topics?.find((x) => x.id === topicKey(t))?.reason ?? 'failed review'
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
				...(claims.usage.topics && { topics: claims.usage.topics }),
				...(claims.usage.reason && { reason: claims.usage.reason })
			}
		: claims.usage;
	// The claims are written in the canonical language: only another one is rendered.
	if (tag === CANONICAL) {
		return {
			...third(
				{
					explanation: { ...claims.explanation, lines: called(claims.explanation.lines, tag) },
					usage: { ...base, cache: { claims: claimsHit, rendering: null } }
				},
				observer,
				tag
			)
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
	return third(
		{
			// A line whose rendering failed is dropped, never shown in English on another page.
			explanation: {
				...claims.explanation,
				locale: tag,
				lines: called(
					rendered.filter((l) => !l.fallback),
					tag
				)
			},
			usage: {
				...renderCalls.reduce((u, c) => withCall(u, c), base),
				cache: { claims: claimsHit, rendering: renderHit }
			}
		},
		observer,
		tag
	);
}

/** The report's perspective (the core's `Report.perspective`): `Signer` when it names none. */
const perspectiveOf = (view: unknown): string => {
	const v = view as {
		result?: { value?: { perspective?: { kind?: string } } };
		value?: { perspective?: { kind?: string } };
	};
	return (v?.result?.value ?? v?.value)?.perspective?.kind ?? 'Signer';
};

/**
 * For a reader who is not the one acting, a line that still says "you" is dropped (fail closed):
 * the writer was told to say "the sender". None left: nothing to add.
 */
function third(r: ExplainResult, observer: boolean, tag: ExplainKey): ExplainResult {
	if (!observer || !r.explanation.lines.length) return r;
	const you = byLang(tag, { zh: /你/, 'zh-TW': /你/, en: /\byou(?:r|rs)?\b/i });
	const lines = r.explanation.lines.filter((l) => !you.test(l.text));
	if (lines.length === r.explanation.lines.length) return r;
	return {
		explanation: { ...r.explanation, lines },
		usage: {
			...r.usage,
			...(!lines.length && { outcome: 'nothing_to_add' as const, reason: 'nothing_new' as const })
		}
	};
}

/**
 * A batch's lines, each said with its call ("Call 2: …", "调用 2：…"): set by code from the line's
 * topic, never by the writer, so a line is always attributable to its call.
 */
const called = (lines: Statement[], tag: ExplainKey): Statement[] =>
	lines.map((l) => {
		const k = topicCallOf(l.topic);
		if (!k) return l;
		const lead = byLang(tag, { zh: `调用 ${k}：`, 'zh-TW': `第 ${k} 個呼叫：`, en: `Call ${k}: ` });
		const text = l.text.replace(
			/^(?:Call \d+:\s*|调用\s*\d+[：:]\s*|第\s*\d+\s*個呼叫[：:]\s*)/,
			''
		);
		return { ...l, text: `${lead}${text}` };
	});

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

/**
 * What one account's cached result depends on beyond the request and the locale (`ResultCache`):
 * the claims' and the sentence's rules, and the models that write and check them.
 */
export function explanationVersion(env: Omit<AiEnv, 'openrouter_key'>): string {
	const m = aiModels(env);
	return [
		CLAIMS_VERSION,
		PLAIN_VERSION,
		m.writer,
		m.verifier,
		m.reader,
		env.ELUME_AI_PLAIN_MODEL?.trim() || DEFAULT_PLAIN_MODEL,
		env.ELUME_AI_PLAIN_CHECK_MODEL?.trim() || m.verifier
	].join('|');
}

/** The rules that make claims: a change is a new key. */
export const CLAIMS_VERSION = 'claims-v10-batch-calls';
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
					usage: emptyUsage('upstream'),
					reason: 'deadline'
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
			usage: emptyUsage(outcome),
			...(error instanceof ExplainError && { reason: error.reason })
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

/** Read, and nothing for a line: no line model asked; the AI read and has nothing to add. */
function nothingNew(tag: ExplainKey, items: EvidenceItem[], fetches: number): ExplainResult {
	const r = skipped(tag, items, { why: '', reason: 'no_topic', kind: 'said' });
	delete r.explanation.skipped;
	delete r.explanation.skipKind;
	return { ...r, usage: { ...r.usage, reason: 'nothing_new', sourceFetches: fetches } };
}

/** No model asked: an empty explanation, outcome `nothing_to_add`, zero calls and cost. */
function skipped(tag: ExplainKey, items: EvidenceItem[], skip: CertainSkip): ExplainResult {
	const { why, reason } = skip;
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
			skipped: why,
			skipKind: skip.kind ?? skipKindOf(why),
			...(skip.contract && { skipContract: skip.contract })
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
			outcome: 'nothing_to_add',
			reason
		}
	};
}
