/**
 * The explanation agent, bounded for speed: write → rules → verify →
 * feedback → rewrite, at most two writer turns over a small context.
 *
 * 1. The writer gets the gist and only the evidence it rests on (plus the
 *    request's specific risks and unknowns) and answers {lines} as strict JSON.
 * 2. The strict review checks every line; the lines that pass their own checks
 *    go to the verifier in ONE batched call (fresh context: each line with its
 *    own cited items). Verdicts are cached.
 * 3. All lines clean: accepted. Otherwise, if there is time, one revision with
 *    the problems; then the lines that passed are kept and the rest dropped.
 *    If no line passed, the gist's fixed sentence stands in (`degraded`), or,
 *    with no gist, the request kind's. Never a line that failed a check. The
 *    first line names the gist's main action: if no kept line does, the gist's
 *    sentence for it goes first (template).
 * `more` counts, by code, the risks and unknowns the lines do not convey.
 * Every call, failed ones included, is metered into `AiUsage`.
 */
import { literal } from '#lib/explain/regex.ts';
import type { BriefSaid } from './brief.ts';
import { readingCites, type Reading, type SourceContext } from './source/context.ts';
import { TOPIC_SCHEMA, topicBlock, topicIdOf, topicKey, topicWords, type Topic } from './topics.ts';
import { ISOLATE_STORE, keys, type SourceStore } from './source/store.ts';
import {
	byAgreement,
	mainOf,
	type BriefView,
	type GistGap,
	type GistOrderPoint,
	type GistPoint
} from '#lib/explain/evidence.ts';
import { manyTemplate, orderTemplate } from '#lib/explain/templates.ts';
import {
	entitiesOf,
	entityProblems,
	entityTable,
	substitute,
	tokenise,
	type Entity
} from '#lib/explain/entities.ts';
import { shortAddress } from '#lib/format/address.ts';
import { EXPLAIN_LOCALES, type ExplainLocaleCode } from '#lib/explain/locales.ts';
import { lengthOf, type ExplainKey } from '#lib/explain/lang.ts';
import { BudgetExceeded, worstCaseUsd, type RunBudget } from './budget.ts';
import { isScope } from '#lib/explain/scope.ts';
import { isGeneric } from '#lib/explain/generic.ts';
import {
	ExplainError,
	type AiCall,
	type AiUsage,
	type EvidenceItem,
	type Explanation,
	type ExplainReason,
	type Statement
} from '#lib/explain/types.ts';
import {
	CODE_NAME,
	MAX_LINES,
	examineStatement,
	shapeOf,
	mend,
	review,
	valuesOf,
	type Violation
} from '#lib/explain/validate.ts';
import { amountsIn, isTruncation } from '#lib/explain/amounts.ts';
import {
	EXPLANATION_SCHEMA,
	MAX_FIRST_TOKENS,
	READER_SYSTEM,
	READING_SCHEMA,
	VERDICTS_SCHEMA,
	VERDICT_SCHEMA,
	VERIFIER_BATCH_SYSTEM,
	VERIFIER_SYSTEM,
	WRITER_SYSTEM,
	estimateTokens,
	requestSideOf,
	readerMessage,
	reviewContextOf,
	verifierBatchMessage,
	verifierMessage,
	writerMessage
} from './prompt.ts';
import {
	ProviderError,
	chatRetrying,
	type ChatMessage,
	type ChatProvider,
	type Meter
} from './provider.ts';

export interface AgentOptions {
	provider: ChatProvider;
	writerModel: string;
	verifierModel: string;
	/** The report's gist (`gistOf`): the skeleton, the ticket, and the fallback line. */
	gist?: GistPoint[];
	/** The gist's gaps (what is not known): shown to the writer with the items stating them. */
	gaps?: GistGap[];
	/** A multi-item order's summary (`Gist.order`): its first line says it as a whole. */
	order?: GistOrderPoint | null;
	/**
	 * What the screen already says (`briefOf`). With it, the lines add to it (one is fine,
	 * none is `nothing_to_add`), no template stands in, and none leads the lines.
	 */
	brief?: BriefView | null;
	/** The brief's lines as the screen shows them, in the locale (`briefSaid`). */
	briefSaid?: BriefSaid[];
	/** Every condition the brief states, as "Kind: text" (`briefConditions`): shown to the verifier. */
	briefConditions?: string[];
	/** Writer turns: the first draft and at most one revision. */
	maxTurns?: number;
	/** Prompt plus completion tokens over all calls. */
	maxTokens?: number;
	deadlineMs?: number;
	/** Per call, capped by what is left of the deadline. */
	callTimeoutMs?: number;
	/** One verifier call for all lines (default), or one per line in parallel. */
	batchVerifier?: boolean;
	/** The called contracts' sources (`sourceContextFor`): their S-items are among `items`. */
	source?: SourceContext | null;
	/** The model that reads a called function's source once (cached when verified); none: no reading. */
	readerModel?: string;
	/** Where verified readings are kept (the isolate's by default). */
	store?: SourceStore;
	/** Items answered after the inspected block (today's provider and explorer answers). */
	hindsight?: string[];
	/** A call the core has no reading for, its source read: line 1 says what it does with your assets. */
	mustSayFunction?: boolean;
	/** The reader is not the one acting (`Report.perspective` Observer): "the sender", never "you". */
	observer?: boolean;
	/** The topics the lines may fill (`topicsOf`), in order; each at most one line, nothing else. */
	topics?: Topic[];
	/** The evidence ids the card's answers rest on (`cardItemIds`): a line needs a cite beyond them. */
	cardItems?: string[];
	/** The grade of each card answer (`what`, `now`, `later`): a line may not contradict a fact or a test run. */
	cardGrades?: Record<string, string>;
	/** The pause before a retried call (tests pass an instant one); not a prompt input. */
	sleep?: (ms: number) => Promise<void>;
	/** The run's spending ceiling (budget.ts): which reader fits, and when to stop. */
	budget?: RunBudget;
}

const WRITER_MAX_TOKENS = 400;
/** The source a reading is given at most (estimated tokens), and its answer at most. */
const READER_PROMPT_TOKENS = 6_000;
const READER_MAX_OUT = 1_500;
/** Review rules whose line is dropped quietly (it adds nothing), not sent back for a fix. */
const REPEATS = new Set(['repeats_card', 'repeats_line']);
const VERIFIER_MAX_TOKENS = 900;
/** Below this much time left, no new call is started. */
const MIN_CALL_MS = 2_500;
/** A revision is worth starting only with this much time left (a writer and a verifier call). */
const REVISION_MS = 4_500;

interface Verdict {
	rolesOk?: boolean;
	/** The claim the line makes that the card does not ('' when the verifier names none). */
	newClaim?: string;
	/** The screen line its cited items show to be wrong (-1 or absent: none). */
	cardConflict?: number;
	/** False when the line only restates what the brief on screen already says (dropped, not failed). */
	adds?: boolean;
	entailed: boolean;
	reason: string;
	reflects: string[];
}

/** Entity tokens in a line, token contracts aside (a token's symbol is part of an amount). */
const tokensOf = (text: string, entities: Entity[]) =>
	new Set(
		[...text.matchAll(/\{\{([a-z_0-9]+)(?:\.name)?\}\}/g)]
			.map((m) => m[1])
			.filter((t) => entities.find((e) => e.token === t)?.kind !== 'token contract')
	);

/** The other side, unnamed. */
const OTHER_SIDE: Record<ExplainKey, RegExp> = {
	en: /\b(?:the other side|the other party|the spender|the recipient|the counterparty)\b/i,
	zh: /对方|收款方|收款人|被授权方/,
	'zh-TW': /對方|接收方|收款方|收款人|被授權方/
};

/** The action word of a brief line's id, per locale (a line with it and the same parties says it again). */
const ACTION_WORDS: Record<string, Record<ExplainKey, RegExp>> = (() => {
	const allow = {
		en: /\b(?:allow\w*|approv\w*|permission|spend\w*|move\w*|take)\b/i,
		zh: /授权|动用|转走|花/,
		'zh-TW': /授權|動用|轉走|花/
	};
	const send = {
		en: /\b(?:send\w*|sent|transfer\w*|pay\w*|goes? to|move\w*)\b/i,
		zh: /转账|转给|发给|转出|付给|转到|进到/,
		'zh-TW': /轉帳|轉給|發送給|發給|轉出|付給|轉到|轉入|進到/
	};
	const call = {
		en: /\b(?:call\w*|run\w*|execut\w*)\b/i,
		zh: /调用|运行|执行/,
		'zh-TW': /呼叫|執行/
	};
	return {
		AllowUnlimited: allow,
		AllowUpTo: allow,
		AllowAll: allow,
		AllowOnce: allow,
		SendAsset: send,
		ReceiveAsset: {
			en: /\b(?:receiv\w*|get\w*|comes? back)\b/i,
			zh: /收到|拿回|到手/,
			'zh-TW': /收到|拿回|到手|換回/
		},
		Swap: {
			en: /\b(?:swap\w*|exchang\w*|trade\w*)\b/i,
			zh: /兑换|换成|换到/,
			'zh-TW': /兌換|換成|換到/
		},
		Revoke: {
			en: /\b(?:revok\w*|take\w* back|remov\w*)\b/i,
			zh: /撤销|收回|清零/,
			'zh-TW': /撤銷|收回|歸零/
		},
		NameDelegate: {
			en: /\b(?:delegat\w*|act\w* for)\b/i,
			zh: /委托|替你|代你/,
			'zh-TW': /委託|替你|代你/
		},
		DelegateAccount: {
			en: /\b(?:delegat\w*|hand\w* over)\b/i,
			zh: /委托|改用|换成/,
			'zh-TW': /委託|改用|換成/
		},
		CallAs: call,
		RunCodeAs: call,
		HandControl: {
			en: /\b(?:control\w*|owner\w*)\b/i,
			zh: /控制|所有者|管理/,
			'zh-TW': /控制|擁有者|管理/
		}
	};
})();

/** Why the loop stopped short of an accepted explanation. */
class Stop extends Error {
	constructor(readonly why: 'turns' | 'time' | 'tokens' | 'upstream' | 'budget') {
		super(why);
	}
}

class Ledger {
	readonly calls: AiCall[] = [];
	turns = 0;
	readonly started = Date.now();

	record(step: AiCall['step'], turn: number, meter: Meter): void {
		this.calls.push({ step, turn, ...meter });
	}

	get tokens(): number {
		return this.calls.reduce((n, c) => n + c.promptTokens + c.completionTokens, 0);
	}

	/** Source fetches made for this run (set by the caller). */
	sourceFetches = 0;
	/** The topics and why each was left out so far (set by the loop). */
	topics: (() => AiUsage['topics']) | null = null;

	usage(outcome: AiUsage['outcome']): AiUsage {
		const sum = (key: 'promptTokens' | 'completionTokens' | 'reasoningTokens' | 'cachedTokens') =>
			this.calls.reduce((n, c) => n + c[key], 0);
		const priced = this.calls.filter((c) => c.costUsd !== null);
		return {
			calls: this.calls,
			turns: this.turns,
			promptTokens: sum('promptTokens'),
			completionTokens: sum('completionTokens'),
			reasoningTokens: sum('reasoningTokens'),
			cachedTokens: sum('cachedTokens'),
			costUsd: priced.length ? priced.reduce((n, c) => n + (c.costUsd ?? 0), 0) : null,
			unpricedCalls: this.calls.length - priced.length,
			sourceFetches: this.sourceFetches,
			...(this.topics && { topics: this.topics() }),
			ms: Date.now() - this.started,
			outcome
		};
	}

	fail(
		code: 'unfaithful' | 'upstream' | 'not_configured',
		message: string,
		reason: ExplainReason
	): ExplainError {
		const outcome = code === 'not_configured' ? 'upstream' : code;
		return new ExplainError(code, message, { usage: { ...this.usage(outcome), reason }, reason });
	}
}

const parse = (text: string | null | undefined): unknown => {
	try {
		return JSON.parse(text ?? '');
	} catch {
		return undefined;
	}
};

const keyOf = (s: Statement) => `${s.cites.join(',')}\u0000${s.text}`;

type ExplainResultOf = { explanation: Explanation; usage: AiUsage };

export async function runAgent(
	items: EvidenceItem[],
	tag: ExplainLocaleCode,
	options: AgentOptions
): Promise<{ explanation: Explanation; usage: AiUsage }> {
	const { provider, writerModel, verifierModel } = options;
	const gist = options.gist ?? [];
	// With source code to read, understanding comes before speed (the owner's call): more
	// time, more turns, more tokens.
	const withSource = items.some((i) => i.group === 'source' && i.basis !== 'Inconclusive');
	const maxTurns = options.maxTurns ?? (withSource ? 3 : 2);
	const maxTokens = options.maxTokens ?? (withSource ? 400_000 : 60_000);
	const deadline = Date.now() + (options.deadlineMs ?? (withSource ? 30_000 : 11_000));
	const callTimeout = options.callTimeoutMs ?? (withSource ? 15_000 : 8_000);
	const batch = options.batchVerifier ?? true;
	const ledger = new Ledger();
	ledger.sourceFetches = options.source?.fetched ?? 0;
	const byId = new Map(items.map((i) => [i.id, i]));
	const verdicts = new Map<string, Verdict>();
	const brief = options.brief?.lead ? options.brief : null;
	const topics = options.topics ?? [];
	const wanted = new Set<string>(topics.map(topicKey));
	/** The topic of each line of the latest normalised answer, by position. */
	const lineTopics: string[] = [];
	/** Topics the writer left out, with why (recorded in usage). */
	const unfilled = new Map<string, string>();
	/** The topic of each accepted line, by its text. */
	const topicOfText = new Map<string, string>();
	/** Internal functions and modifiers the source slices name (never T1's subject). */
	const internals = [
		...new Set(
			(options.source?.sections ?? []).flatMap((sec) =>
				sec.pieces.flatMap((p) => {
					const m = /^(?:function (?:\w+\.)?(\w+)|modifier (\w+))/.exec(p.what);
					const n = m?.[1] ?? m?.[2];
					const called = /^(\w+)\(/.exec(sec.signature)?.[1];
					return n && n !== called && !/the called function/.test(p.what) ? [n] : [];
				})
			)
		)
	];
	if (topics.length) {
		ledger.topics = () =>
			topics.map((t) => ({
				id: topicKey(t),
				filled: false,
				...(unfilled.has(topicKey(t)) && { reason: unfilled.get(topicKey(t)) })
			}));
	}
	/** What the card above the lines says (its rendered answers and their captions). */
	const card = (options.briefSaid ?? []).flatMap((l) => [l.text, ...l.notes]);
	const cardItems = new Set(options.cardItems ?? []);
	/** The brief's lines as shown, for the verifier's "adds": a line restating one is dropped. */
	const screen = (options.briefSaid ?? []).map(
		(l) => `${l.text}${l.notes.length ? ` (${l.notes.join('; ')})` : ''}`
	);
	const context = {
		...reviewContextOf(gist, options.gaps ?? [], items, brief),
		...(brief && card.length && { card }),
		...(options.hindsight?.length && { hindsight: options.hindsight }),
		...(options.mustSayFunction && { mustSayFunction: true })
	};
	const entities = entitiesOf(gist, items);
	/**
	 * Items that say only what the request does (its own data, decoded call, effects, test
	 * run, the gist's points): a line citing nothing else adds no other fact.
	 */
	const gistCites = new Set(gist.flatMap((p) => [...p.cites, ...(p.counterCites ?? [])]));
	/** The rows the brief's lines rest on (their sources), by title: the screen already shows them. */
	const leadTitles = new Set(
		brief
			? [brief.lead!, ...brief.also, ...brief.watch].flatMap((l) => l.sources.map((x) => x.title))
			: []
	);
	const actionCites = new Set(
		items
			.filter(
				(i) =>
					gistCites.has(i.id) ||
					leadTitles.has(i.label) ||
					(['request', 'effect', 'signature', 'simulation', 'readable', 'inference'].includes(
						i.group
					) &&
						!i.label.startsWith('Card: '))
			)
			.map((i) => i.id)
	);
	/** The brief's action lines (lead, also), each as its id and its non-token entity tokens. */
	const actionLines = (options.briefSaid ?? [])
		.filter((l) => brief && (l.place === 'lead' || l.place === 'also'))
		.map((l) => {
			let text = l.text;
			for (const e of entities) text = text.split(shortAddress(e.address)).join(e.address);
			return { id: l.id, tokens: tokensOf(tokenise(text, entities, tag), entities) };
		});
	/**
	 * Deterministic restatement: the line's entity tokens (token contracts aside) are exactly
	 * a lead or also line's, it has that line's action word, and it cites only action items.
	 */
	const restated = (written: string, cites: string[]) =>
		cites.every((id) => actionCites.has(id)) &&
		actionLines.some((l) => {
			const action = ACTION_WORDS[l.id]?.[tag];
			const named = tokensOf(written, entities);
			// "对方", "the other side": the lead's party, unnamed.
			const mine = named.size === 0 && OTHER_SIDE[tag].test(written) ? l.tokens : named;
			return (
				!!action &&
				action.test(written) &&
				mine.size === l.tokens.size &&
				[...mine].every((t) => l.tokens.has(t))
			);
		});
	/** Each substituted line's cites as the writer gave them. */
	const ownCites = new Map<string, string[]>();
	/** Each substituted line's text as the writer tokenised it (for the verifier). */
	const tokenised = new Map<string, string>();
	const mendable = {
		names: gist.flatMap((p) =>
			[p.party, p.counter?.party, p.asset, p.counter?.asset].flatMap((x) =>
				x?.identity ? [x.identity.name] : []
			)
		),
		addresses: context.addresses ?? [],
		wanted: [...(context.counts ?? []), ...(context.run ?? [])]
	};

	let first = writerMessage(
		items,
		tag,
		gist,
		options.gaps ?? [],
		options.order ?? null,
		entitiesOf(gist, items),
		brief,
		options.briefSaid ?? []
	);
	if (estimateTokens(WRITER_SYSTEM) + estimateTokens(first) > MAX_FIRST_TOKENS) {
		throw new ExplainError('too_large', 'the report is too large to explain', {
			usage: ledger.usage('too_large')
		});
	}

	const timeLeft = () => deadline - Date.now();
	/** A call went unanswered: with nothing verified, that is an outage, not an explanation. */
	let outage = false;
	/** One metered call. Out of time: Stop. A failed call: recorded, then ExplainError with usage. */
	async function call(
		step: AiCall['step'],
		turn: number,
		request: Parameters<ChatProvider['chat']>[0]
	) {
		if (timeLeft() < MIN_CALL_MS) throw new Stop('time');
		const timeoutMs = Math.min(callTimeout, timeLeft());
		try {
			// A region refusal or a 5xx is asked again (another request often lands on another
			// endpoint), within the deadline; each failed attempt is recorded, none is charged.
			const reply = await chatRetrying(
				provider,
				{ ...request, timeoutMs },
				{
					timeLeft,
					minMs: MIN_CALL_MS,
					failed: (e) => ledger.record(step, turn, e.meter),
					...(options.sleep && { sleep: options.sleep })
				}
			);
			ledger.record(step, turn, reply.meter);
			if (reply.finish === 'refusal') {
				throw ledger.fail('upstream', 'the model declined', 'model_declined');
			}
			return reply;
		} catch (error) {
			// Not made: the run's budget cannot cover it (budget.ts). What passed so far stands.
			if (error instanceof BudgetExceeded) throw new Stop('budget');
			if (error instanceof ProviderError) {
				ledger.record(step, turn, error.meter);
				if (timeoutMs < callTimeout && error.meter.error === 'no answer in time') {
					outage = true;
					throw new Stop('time');
				}
				throw ledger.fail(error.code, error.message, error.reason);
			}
			throw error;
		}
	}

	/** With the card on the verifier's screen, "adds" fails closed: unsure is no. */
	const closed = () => !!brief && (options.briefSaid ?? []).length > 0;
	const verdictOf = (
		v: Partial<Verdict> | undefined,
		s: Statement,
		batch = false
	): Verdict | null =>
		v && typeof v.entailed === 'boolean' && typeof v.reason === 'string'
			? {
					// An entity in a role other than its own is never entailed.
					entailed: v.entailed && v.rolesOk !== false,
					reason: v.rolesOk === false ? `an entity is in the wrong role: ${v.reason}` : v.reason,
					reflects: (Array.isArray(v.reflects) ? v.reflects.map(String) : []).filter((id) =>
						s.cites.includes(id)
					),
					adds: batch && closed() ? v.adds === true : v.adds !== false,
					...(typeof v.newClaim === 'string' && { newClaim: v.newClaim.trim() }),
					...(batch &&
						typeof v.cardConflict === 'number' &&
						v.cardConflict >= 0 &&
						v.cardConflict < screen.length && { cardConflict: Math.floor(v.cardConflict) })
				}
			: null;

	/** The verifier on one line, in a fresh context; one retry if its answer is malformed. */
	async function verifyOne(s: Statement, turn: number): Promise<Verdict> {
		const cited = s.cites.map((id) => byId.get(id)!);
		for (let attempt = 0; attempt < 2; attempt++) {
			const reply = await call('verifier', turn, {
				model: verifierModel,
				messages: [
					{ role: 'system', content: VERIFIER_SYSTEM },
					{ role: 'user', content: verifierMessage(s.text, cited, gist) }
				],
				schema: { name: 'verdict', schema: VERDICT_SCHEMA },
				maxTokens: VERIFIER_MAX_TOKENS,
				timeoutMs: callTimeout
			});
			const v = verdictOf(parse(reply.message.content) as Partial<Verdict>, s);
			if (v) return v;
		}
		throw ledger.fail('upstream', 'the verifier returned no verdict', 'verifier_no_verdict');
	}

	/** Verdicts for the lines not judged yet: one batched call, or one per line. */
	async function verifyAll(lines: Statement[], turn: number): Promise<void> {
		const pending = [...new Map(lines.map((s) => [keyOf(s), s])).values()].filter(
			(s) => !verdicts.has(keyOf(s))
		);
		if (pending.length === 0) return;
		if (ledger.tokens + pending.length * (VERIFIER_MAX_TOKENS + 2_000) > maxTokens) {
			throw new Stop('tokens');
		}
		if (batch) {
			const reply = await call('verifier', turn, {
				model: verifierModel,
				messages: [
					{ role: 'system', content: VERIFIER_BATCH_SYSTEM },
					{
						role: 'user',
						content: verifierBatchMessage(
							pending.map((s) => ({
								text: s.text,
								tokenised: tokenised.get(s.text),
								cited: s.cites.map((id) => byId.get(id)!)
							})),
							gist,
							entities.length ? entityTable(entities) : '',
							brief ? screen : [],
							brief ? (options.briefConditions ?? []) : []
						)
					}
				],
				schema: { name: 'verdicts', schema: VERDICTS_SCHEMA },
				maxTokens: VERIFIER_MAX_TOKENS * pending.length,
				timeoutMs: callTimeout
			});
			const answer = parse(reply.message.content) as
				{ verdicts?: (Partial<Verdict> & { index?: number })[] } | undefined;
			for (const v of answer?.verdicts ?? []) {
				const s = typeof v.index === 'number' ? pending[v.index] : undefined;
				const verdict = s && verdictOf(v, s, true);
				if (s && verdict) verdicts.set(keyOf(s), verdict);
			}
		}
		// Unbatched, or what the batch left unanswered: one call per line, in parallel.
		const left = pending.filter((s) => !verdicts.has(keyOf(s)));
		const settled = await Promise.allSettled(
			left.map(async (s) => verdicts.set(keyOf(s), await verifyOne(s, turn)))
		);
		const failed = settled.find((r) => r.status === 'rejected');
		if (failed) {
			const reason = (failed as PromiseRejectedResult).reason;
			throw reason instanceof ExplainError
				? ledger.fail(reason.code as 'upstream', reason.message, reason.reason)
				: reason;
		}
	}

	/** What the lines leave out, counted: risks, and undetermined/limit items (the scope aside). */
	const moreThan = (lines: Statement[]) => {
		const conveyed = new Set(
			lines.flatMap((s) => (s.template ? s.cites : (verdicts.get(keyOf(s))?.reflects ?? [])))
		);
		const untold = (f: (i: EvidenceItem) => boolean) =>
			items.filter((i) => f(i) && !conveyed.has(i.id)).length;
		return {
			risks: untold((i) => i.group === 'risk'),
			unknowns: untold((i) => (i.group === 'undetermined' || i.group === 'limit') && !isScope(i))
		};
	};

	const modelName = () => {
		const writer = [...ledger.calls].reverse().find((c) => c.step === 'writer' && c.ok);
		return `${provider.name}/${writer?.model ?? writerModel}`;
	};

	/** A line citing source code carries whose source it reads, and that source's standing. */
	const standingOf = (s: Statement): Statement => {
		const of = (options.source?.sections ?? []).filter((sec) =>
			sec.pieces.some((p) => s.cites.includes(p.id))
		);
		return of.length
			? {
					...s,
					source: of.map((sec) => `${sec.name || sec.address}'s source, ${sec.standing}`).join('; ')
				}
			: s;
	};
	const explanation = (lines: Statement[], degraded: boolean): Explanation => ({
		locale: tag,
		// Each line keeps its role-token form (for rendering into another locale).
		lines: lines.map((s) => {
			const tokens = tokenised.get(s.text);
			const topic = topicOfText.get(s.text);
			const conflict = conflicts.get(s.text);
			return {
				...standingOf(s),
				...(tokens && tokens !== s.text && { tokens }),
				...(topic && { topic }),
				...(conflict && { conflict: { card: conflict } })
			};
		}),
		more: moreThan(lines),
		verified: true,
		degraded,
		turns: ledger.turns,
		model: modelName()
	});

	/** The lines of the latest submission that passed both checks. */
	let passed: Statement[] = [];
	/** Lines whose cited source contradicts the card's interpretation: the card's words. */
	const conflicts = new Map<string, string>();
	/**
	 * Why the latest submission's lines were refused, when they were (the first rule a line broke,
	 * else the verifier); null when the writer left every topic empty or only restated the card.
	 */
	let rejection: ExplainReason | null = null;
	/** The latest refusal of any turn: a writer that then leaves its lines out still had them refused. */
	let refused: ExplainReason | null = null;
	/** No line: "nothing passed verification" when lines were refused, else "nothing new". */
	const emptyResult = (): ExplainResultOf => {
		const out = { explanation: explanation([], false), usage: ledger.usage('nothing_to_add') };
		const why = rejection ?? refused;
		if (why) out.explanation.unverified = why;
		out.usage.reason = why ?? 'nothing_new';
		return out;
	};

	/** One submission: the accepted explanation, or the problems to send back. */
	/**
	 * The writer's answer as topic lines: only the requested topics, at most one line each, in
	 * their order; a topic left empty is "not supported by the source" (recorded, not a line).
	 */
	function byTopic(raw: unknown): unknown {
		if (!topics.length || raw === undefined) return raw;
		const lines = (raw as { lines?: { topic?: unknown; text?: unknown; cites?: unknown }[] }).lines;
		if (!Array.isArray(lines)) return raw;
		const got = new Map<string, { text: string; cites: string[] }>();
		for (const l of lines) {
			const topic = typeof l.topic === 'string' ? l.topic : '';
			if (!wanted.has(topic) || got.has(topic)) continue;
			const text = typeof l.text === 'string' ? l.text.trim() : '';
			if (!text) {
				unfilled.set(topic, 'not supported by the source');
				continue;
			}
			unfilled.delete(topic);
			got.set(topic, { text, cites: Array.isArray(l.cites) ? l.cites.map(String) : [] });
		}
		const ordered = topics.filter((t) => got.has(topicKey(t)));
		lineTopics.length = 0;
		lineTopics.push(...ordered.map(topicKey));
		return { lines: ordered.map((t) => got.get(topicKey(t))!) };
	}

	async function submit(raw: unknown, turn: number): Promise<Explanation | Violation[]> {
		// The writer refers to entities only by token: checked as written, then substituted.
		const shaped = shapeOf(raw);
		const tokenProblems: Violation[] = [];
		const readable = shaped
			? {
					lines: shaped.lines.map((l, i) => {
						// Without a table (no gist), there is nothing to tokenise against.
						for (const p of entities.length ? entityProblems(l.text, entities, tag) : []) {
							tokenProblems.push({ statement: `lines[${i}]`, rule: p.rule, message: p.message });
						}
						const text = substitute(l.text, entities, tag);
						tokenised.set(text, l.text);
						if (lineTopics[i]) topicOfText.set(text, lineTopics[i]);
						// The writer's own cites (before code completes them with address holders).
						if (Array.isArray(l.cites)) ownCites.set(text, l.cites.map(String));
						return { ...l, text };
					})
				}
			: raw;
		// T1 speaks of the user's assets or control, never of the code's internals.
		if (shaped) {
			shaped.lines.forEach((l, i) => {
				const topic = topics.find((t) => topicKey(t) === lineTopics[i]);
				// T2 quotes the contract's own revert text verbatim.
				if (topic?.quote && !l.text.includes(topic.quote)) {
					tokenProblems.push({
						statement: `lines[${i}]`,
						rule: 'topic_quote',
						message: `Quote the contract's revert text exactly, in double quotes: "${topic.quote}".`
					});
				}
				// An argument name is a reference in backticks, never the explanation itself.
				const outside = l.text.replace(/`[^`]*`/g, ' ');
				const argNames = (topic?.args ?? []).filter((n) =>
					new RegExp(`(?<![A-Za-z0-9_])${literal(n)}(?![A-Za-z0-9_])`).test(outside)
				);
				if (argNames.length) {
					tokenProblems.push({
						statement: `lines[${i}]`,
						rule: 'topic_argname',
						message: `${argNames.join(', ')}: an argument name explains nothing to the user. Say whose account or what it is in words ("your account", "the minimum you set"), and put the name after it in backticks only as a reference (\`${argNames[0]}\`).`
					});
				}
				// A run that moves nothing says so at the end, not leaving it to the reader.
				if (
					topic?.ending &&
					!/\bnothing (?:is|would be|gets?) moved\b|\bnothing moves\b/i.test(l.text)
				) {
					tokenProblems.push({
						statement: `lines[${i}]`,
						rule: 'topic_unended',
						message: `The run moves none of the user's assets: end the line with ", ${topic.ending}".`
					});
				}
				// A token minted or burned is named as the card shows it, never "a debt token".
				const minted = /\b(?:mint\w*|burn\w*|debts?|receipts?|shares?)\b|铸造|销毁|债务|份额/i;
				if (
					topic?.unfamiliar?.length &&
					minted.test(l.text) &&
					!topic.unfamiliar.some((sym) => l.text.includes(sym))
				) {
					tokenProblems.push({
						statement: `lines[${i}]`,
						rule: 'topic_unnamed',
						message: `Name the token as the card shows it (${topic.unfamiliar.join(', ')}), not "a debt token" or "the debt": the user sees that name in the balance changes.`
					});
				}
				// Code run AS an account moves that account's assets: never "its own", and an owner
				// it checks is the account's storage, not determined here.
				if (topic?.runsAs) {
					const t = l.text;
					const own =
						/\b(?:it holds|it owns|its own\b|its (?:ETH|tokens?|funds|assets|balances?|ether)\b)/i.test(
							t
						) ||
						/\{\{[a-z_0-9]+\}\}'s (?:own )?(?:ETH|tokens?|funds|assets|balances?|ether)\b/i
							.exec(t)?.[0]
							.startsWith('{{account') === false;
					const named =
						/\{\{account(?:_\d+)?\}\}|\bthe Safe\b|\byour (?:account|wallet|ETH|tokens|funds|assets)\b/i.test(
							t
						);
					// A stored owner is the account's storage (not determined); a fixed one is never "its".
					const owner = topic.runsAs.ownerFromStorage
						? /\bowner\b/i.test(t) && !/\bstorage\b|\bnot determined\b/i.test(t)
						: /\b(?:its|the code's|the contract's) owner\b/i.test(t);
					if (own || !named || owner) {
						tokenProblems.push({
							statement: `lines[${i}]`,
							rule: 'topic_whose',
							message: [
								own || !named
									? `This code runs as ${topic.runsAs.account}: the assets it moves are ${topic.runsAs.account === 'the Safe' ? "the Safe's" : 'yours'}, never the code's own. Say "${topic.runsAs.account === 'the Safe' ? "the Safe's ETH and tokens" : 'your ETH and tokens'}", not "its" or "it holds".`
									: '',
								owner
									? topic.runsAs.ownerFromStorage
										? `The owner it checks is read from ${topic.runsAs.account === 'the Safe' ? "the Safe's" : "your account's"} storage, not the code's: say it is whoever that storage holds as owner, not determined here.`
										: 'The caller it checks is one address fixed in the code, the same whichever account runs it: say so, not "its owner".'
									: ''
							]
								.filter(Boolean)
								.join(' ')
						});
					}
				}
				// T4 names the message's own recipients and amounts, never others.
				if (topic?.message) {
					const shown = substitute(l.text, entities, tag);
					const verifying = (options.source?.sections ?? [])
						.filter((sec) => sec.role === 'verifying')
						.flatMap((sec) => [sec.address, sec.via ?? ''])
						.map((a) => a.toLowerCase());
					const strayAddr = (shown.match(/0x[0-9a-fA-F]{40}/g) ?? []).filter(
						(a) =>
							!topic.message!.addresses.includes(a.toLowerCase()) &&
							!verifying.includes(a.toLowerCase())
					);
					const strayAmt = amountsIn(shown).filter(
						(x) => !topic.message!.amounts.includes(x.value.replace(/,/g, ''))
					);
					if (strayAddr.length || strayAmt.length) {
						tokenProblems.push({
							statement: `lines[${i}]`,
							rule: 'topic_message',
							message: `A recipient or amount must be exactly the signed message's: ${[...strayAddr, ...strayAmt.map((x) => `${x.value}${x.unit ? ` ${x.unit}` : ''}`)].join(', ')} is not in it.`
						});
					}
				}
				// T1 agrees with the run's balance changes on the card: no token it does not show.
				if (topic?.id === 'T1' && topic.changes?.length) {
					const shown = new Set(topic.changes.map((c) => c.symbol.toLowerCase()));
					// A symbol is an all-caps word the evidence uses (USDC, WETH…), or one the card changes.
					const hay = items.map((it) => `${it.label} ${it.text}`).join(' ');
					const symbols = new Set(
						[...hay.matchAll(/(?<![A-Za-z0-9])([A-Z][A-Z0-9]{1,9})(?![A-Za-z0-9])/g)].map(
							(m) => m[1]
						)
					);
					const named = [...l.text.matchAll(/(?<![A-Za-z0-9])([A-Z][A-Z0-9]{1,9})(?![A-Za-z0-9])/g)]
						.map((m) => m[1])
						.filter((sym) => symbols.has(sym) || topic.changes!.some((c) => c.symbol === sym));
					const stray = named.filter((sym) => !shown.has(sym.toLowerCase()));
					const amounts = amountsIn(l.text).filter(
						(x) => x.unit && shown.has(x.unit.toLowerCase())
					);
					const wrong = amounts.filter(
						(x) =>
							!topic.changes!.some(
								(c) =>
									c.symbol.toLowerCase() === x.unit!.toLowerCase() &&
									c.amount.replace(/,/g, '').includes(x.value.replace(/,/g, ''))
							)
					);
					if (stray.length || wrong.length) {
						tokenProblems.push({
							statement: `lines[${i}]`,
							rule: 'topic_contradicts',
							message: `The card's simulated changes are ${topic.changes.map((c) => `${c.sign} ${c.amount} ${c.symbol}`).join('; ')}: ${[...stray.map((x) => `${x} is not among them`), ...wrong.map((x) => `${x.value} ${x.unit} does not match`)].join('; ')}.`
						});
					}
				}
				if (topicIdOf(lineTopics[i]) !== 'T1') return;
				const named = internals.filter((n) =>
					new RegExp(`(?<![A-Za-z0-9_])${literal(n)}(?![A-Za-z0-9_])`).test(l.text)
				);
				const underscored = [...l.text.matchAll(/(?<![A-Za-z0-9_])_[A-Za-z]\w*/g)].map((m) => m[0]);
				const bad = [...new Set([...named, ...underscored])];
				if (bad.length) {
					tokenProblems.push({
						statement: `lines[${i}]`,
						rule: 'topic_internal',
						message: `${bad.join(', ')}: an internal function or modifier. Say what happens to the user's assets or control (who is paid, from where, what is granted or extended), not which internal code runs.`
					});
				}
			});
		}
		// Cites completed and surplus lines trimmed by code first (validate.ts `mend`): no sentence changes.
		const reviewed = review(mend(readable, items, mendable), items, tag, context);
		const { statements } = reviewed;
		// A line that only repeats the card or another line is left out, not sent back.
		const repeated = new Set(
			reviewed.violations.flatMap((v) => (REPEATS.has(v.rule) && v.statement ? [v.statement] : []))
		);
		// Under a card, saying that the run changes control is the card's duty (Contract 1), not a
		// line's: a topic line about what the new code can do is not refused for leaving it out.
		// A topic line with its own word ceiling (`topicWords`: it must carry fixed words) is held
		// to that ceiling, the one its writer was told, not the usual sentence's.
		const withinTopic = (v: Violation) => {
			if (v.rule !== 'plain_length' || !/^\d+ words? \(about/.test(v.message)) return false;
			const i = Number(/^lines\[(\d+)\]$/.exec(v.statement ?? '')?.[1] ?? -1);
			const topic = topics.find((t) => topicKey(t) === lineTopics[i]);
			const max = topic ? topicWords(topic) : null;
			const text = statements?.lines[i]?.text ?? '';
			return max !== null && !!text && lengthOf(text, tag) <= max;
		};
		const violations = [
			...tokenProblems,
			...reviewed.violations.filter(
				(v) => !REPEATS.has(v.rule) && !(brief && v.rule === 'point_unsaid') && !withinTopic(v)
			)
		];
		const accepted =
			statements && violations.length === 0
				? { lines: statements.lines.filter((_, i) => !repeated.has(`lines[${i}]`)) }
				: null;
		if (!statements) return violations;
		const own = new Set([
			...repeated,
			...violations.flatMap((v) => (v.statement ? [v.statement] : []))
		]);
		// A line that only says the brief's action again is left out before the verifier sees it.
		statements.lines.forEach((s, i) => {
			if (restated(tokenised.get(s.text) ?? s.text, ownCites.get(s.text) ?? s.cites)) {
				own.add(`lines[${i}]`);
			}
			// Novelty by cites: a line resting only on what the card rests on restates it.
			if (brief && cardItems.size && s.cites.every((id) => cardItems.has(id))) {
				own.add(`lines[${i}]`);
			}
		});
		// A topic line left out keeps why, for the usage record.
		const leftOut = (i: number, why: string) => {
			if (lineTopics[i]) unfilled.set(lineTopics[i], `left out: ${why}`);
		};
		reviewed.violations.forEach((v) => {
			const i = Number(/^lines\[(\d+)\]$/.exec(v.statement ?? '')?.[1] ?? -1);
			if (REPEATS.has(v.rule) && i >= 0) leftOut(i, v.rule);
		});
		statements.lines.forEach((_, i) => {
			if (
				own.has(`lines[${i}]`) &&
				!repeated.has(`lines[${i}]`) &&
				!violations.some((v) => v.statement === `lines[${i}]`)
			)
				leftOut(i, 'restates the card');
		});
		const strictOk = statements.lines.filter((_, i) => !own.has(`lines[${i}]`));
		await verifyAll(strictOk, turn);
		const problems = [...violations];
		const ok: Statement[] = [];
		/** Under a brief, an entailed line that adds nothing to it is left out, not sent back. */
		/** Its cites beyond the card's must carry its claim (be among what it conveys). */
		const padded = (s: Statement): string | null => {
			if (!brief || !cardItems.size) return null;
			const novel = s.cites.filter((id) => !cardItems.has(id));
			const verdict = verdicts.get(keyOf(s));
			const reflects = verdict?.reflects ?? [];
			// Novelty resting only on source ranges: the verifier must name the claim not on the card.
			const bySource = novel.length > 0 && novel.every((id) => byId.get(id)?.group === 'source');
			if (novel.length === 0) return 'cites only the card';
			// Its cites beyond the card carry nothing it says, and the verifier names no claim the
			// card lacks: the line says the card again. (One that does name such a claim is
			// mis-cited, not a restatement: `miscited`, sent back.)
			if (reflects.length > 0 && !novel.some((id) => reflects.includes(id)) && !verdict?.newClaim)
				return `conveys only the card's items (${reflects.join(', ')})`;
			if (bySource && verdict?.newClaim === '' && !topicOfText.has(s.text))
				return 'no claim the card lacks';
			return null;
		};
		/**
		 * A line with a claim the card lacks (the verifier names it) whose cites beyond the card
		 * carry none of what it says: the claim rests on nothing it cites. Not a restatement to
		 * leave out quietly (that dropped Bybit's reading of the new code, round 8): sent back to
		 * cite what shows it. Null when its cites are fine.
		 */
		const miscited = (s: Statement, i: number): string | null => {
			if (!brief || !cardItems.size || conflicts.has(s.text)) return null;
			const verdict = verdicts.get(keyOf(s));
			if (!verdict?.newClaim || verdict.adds === false) return null;
			const novel = s.cites.filter((id) => !cardItems.has(id));
			const reflects = verdict.reflects;
			if (!novel.length || !reflects.length || novel.some((id) => reflects.includes(id)))
				return null;
			const topic = lineTopics[i];
			const wanted = topics.find((t) => topicKey(t) === topic)?.cites ?? [];
			return `It says something the card does not ("${verdict.newClaim}"), but it cites only what the card already rests on (${reflects.join(', ')}): cite the items that show it${wanted.length ? ` (${wanted.join(', ')})` : ''}, or leave the line out.`;
		};
		/** Why an entailed line adds nothing to the card (for the usage record), or null. */
		const restates = (s: Statement): string | null => {
			if (conflicts.has(s.text) || !brief) return null;
			if (verdicts.get(keyOf(s))?.adds === false) return 'the verifier: says what the screen says';
			const pad = padded(s);
			if (pad) return pad;
			return restated(tokenised.get(s.text) ?? s.text, ownCites.get(s.text) ?? s.cites)
				? "the lead's action and parties again"
				: null;
		};
		statements.lines.forEach((s, i) => {
			if (own.has(`lines[${i}]`)) return;
			const v = verdicts.get(keyOf(s));
			// The source against the card: never against a fact or a test run's row; against its
			// interpretation, shown beside the line with the card's words.
			if (v?.entailed && v.cardConflict !== undefined) {
				const said = (options.briefSaid ?? [])[v.cardConflict];
				const grade = said?.label ? (options.cardGrades?.[said.label] ?? '') : '';
				if (/^(?:Fact|Simulation)$/.test(grade)) {
					problems.push({
						statement: `lines[${i}]`,
						rule: 'contradicts_fact',
						message: `This contradicts what the card states as ${grade === 'Fact' ? 'a fact' : "a test run's result"} ("${said!.text}"): say only what the cited items show that does not deny it, or leave the topic empty.`
					});
					return;
				}
				if (said) conflicts.set(s.text, said.text);
				ok.push(s);
				return;
			}
			const wrong = v?.entailed ? miscited(s, i) : null;
			if (wrong) {
				problems.push({ statement: `lines[${i}]`, rule: 'not_entailed', message: wrong });
				return;
			}
			const same = v?.entailed ? restates(s) : null;
			if (same) return leftOut(i, `adds nothing to the card (${same})`);
			if (v?.entailed) ok.push(s);
			else if (v) {
				problems.push({
					statement: `lines[${i}]`,
					rule: 'not_entailed',
					message: `Not supported by its cited items: ${v.reason}`
				});
			}
		});
		if (ok.length > 0) passed = ok.slice(0, MAX_LINES);
		// What refused this submission's lines, for "nothing passed verification".
		const firstRule = problems.find((p) => p.rule !== 'not_entailed')?.rule;
		rejection = problems.length
			? firstRule
				? `writer_rejected:${firstRule}`
				: 'verifier_rejected'
			: null;
		if (rejection) refused = rejection;
		if (accepted && problems.length === 0) {
			return explanation(
				accepted.lines.filter((s) => !restates(s)),
				false
			);
		}
		return problems;
	}

	/**
	 * What a template line about a point may cite: the point's own items, its arriving leg, its
	 * standing's, and the item stating each token symbol for that token (a collection's symbol()).
	 */
	const groundOf = (point: GistPoint): string[] => {
		const named = [point.asset, point.counter?.asset].flatMap((a) =>
			a?.symbol && a.native
				? items
						.filter((i) =>
							new RegExp(`(?<![A-Za-z])${literal(a.symbol)}(?![A-Za-z])`).test(
								`${i.label} ${i.text}`
							)
						)
						.slice(0, 1)
						.map((i) => i.id)
				: a?.symbol && a.address
					? items
							.filter((i) => {
								const t = `${i.section} ${i.label} ${i.text}`;
								return t.toLowerCase().includes(a.address.toLowerCase()) && t.includes(a.symbol);
							})
							// The request's own or a token's own statement before a test run's row.
							.sort((x, y) => Number(x.basis === 'Simulated') - Number(y.basis === 'Simulated'))
							.slice(0, 1)
							.map((i) => i.id)
					: []
		);
		// "Safe" is a name only where a cited item names the Safe.
		const safe =
			point.accountKind === 'Safe' && point.account
				? items
						.filter((i) => {
							const t = `${i.section} ${i.label} ${i.text}`;
							return /\bSafe\b/.test(t) && t.toLowerCase().includes(point.account.toLowerCase());
						})
						.slice(0, 1)
						.map((i) => i.id)
				: [];
		return [
			...new Set([
				...point.cites,
				...(point.counterCites ?? []),
				...(point.standing?.cites ?? []),
				...named,
				...safe
			])
		];
	};

	/** The gist's fixed sentence (primary point first), or the request kind's; null if none passes. */
	function fallbackLine(withoutRun = false): Statement | null {
		const holdersOf = (text: string) =>
			(text.match(/\b0x[0-9a-f]{40}(?![0-9a-z])/gi) ?? []).flatMap((address) => {
				const holder = items.find((i) =>
					`${i.section} ${i.label} ${i.text}`.toLowerCase().includes(address.toLowerCase())
				);
				return holder ? [holder.id] : [];
			});
		// The items stating each amount the sentence gives.
		const valueHolders = (text: string) =>
			[...valuesOf(text)].flatMap((v) => {
				const h = items.find((i) => `${i.label} ${i.text}`.includes(v));
				return h ? [h.id] : [];
			});
		const faithful = (text: string, cites: string[]): Statement | null => {
			const all = [...new Set([...cites, ...holdersOf(text), ...valueHolders(text)])];
			const check = (t: string) =>
				examineStatement({ text: t, cites: all }, items, tag, 0, { counts: context.counts });
			let { statement, violations } = check(text);
			// A sentence resting on a test run says so, in the locale's words.
			if (violations.some((v) => v.rule === 'basis_unsaid')) {
				({ statement, violations } = check(EXPLAIN_LOCALES[tag].gist.fromRun(text)));
			}
			return violations.every((v) => v.style) ? { ...statement, template: true } : null;
		};
		const main = mainOf(gist);
		const textOf = (ids: string[]) =>
			ids
				.map((id) => byId.get(id)!)
				.map((i) => `${i.section} ${i.label} ${i.text}`)
				.join('\n');
		// A multi-item order as a whole: "N items of M collections for X in total".
		if (options.order && main?.kind === 'Order') {
			const cites = [...new Set([...options.order.cites, ...gist.flatMap((p) => p.cites)])];
			const text = orderTemplate(options.order, main.until, textOf(cites), tag);
			const line = text && faithful(text, cites);
			if (line) return line;
		}
		// Several permissions to one party (an EIP-7702 batch): one sentence with the count.
		const alike = main ? gist.filter((p) => p.kind === main.kind) : [];
		if (alike.length >= 3) {
			const cites = [...new Set(alike.flatMap((p) => groundOf(p)))];
			const text = manyTemplate(alike, tag);
			const line = text && faithful(text, cites);
			if (line) return line;
		}
		// The main item first, then the rest in the core's order.
		const ordered = byAgreement(gist);
		for (const point of main ? [main, ...ordered.filter((p) => p !== main)] : ordered) {
			// Control is the main point only when nothing else is (a delegate named at a contract).
			const secondary =
				['NoMovement', 'Hook'].includes(point.kind) ||
				(point.kind === 'Control' && gist.some((p) => !['NoMovement', 'Control'].includes(p.kind)));
			if (point.cites.length === 0 || secondary) {
				continue;
			}
			// Without the run's return, the line rests on the request's own data, not the run's rows.
			const bare = withoutRun && point.kind === 'Swap';
			const cites = bare
				? [
						...new Set([
							...requestSideOf(point, items),
							...groundOf(point).filter((id) => byId.get(id)!.basis !== 'Simulated')
						])
					]
				: groundOf(point);
			const names = cites
				.map((id) => byId.get(id)!)
				.map((i) => `${i.section} ${i.label} ${i.text}`)
				.join('\n');
			const text = EXPLAIN_LOCALES[tag].gist.point(
				bare ? { ...point, withoutRun: true } : point,
				names
			);
			// What the request's own data states (a decoded approve, its risk) needs no "test run":
			// the sentence says what the request is first, then what only the run showed.
			if (context.actionGrounded && point.basis === 'Simulated' && point.kind !== 'Swap') {
				const addrs = [point.party?.address, point.asset?.address]
					.filter((x): x is string => !!x)
					.map((x) => x.toLowerCase());
				const own = items
					.filter(
						(i) =>
							i.basis !== 'Simulated' &&
							!isGeneric(i) &&
							(i.group === 'risk' || i.group === 'signature' || i.section === 'Request') &&
							addrs.some((x) => i.text.toLowerCase().includes(x))
					)
					.slice(0, 2)
					.map((i) => i.id);
				// A permission's extent (no limit, no expiry) is the run's: those rows stay cited.
				const grounded = [
					...new Set([
						...own,
						...(point.kind === 'Allow'
							? cites
							: cites.filter((id) => byId.get(id)!.basis !== 'Simulated'))
					])
				];
				const said = grounded
					.map((id) => byId.get(id)!)
					.map((i) => `${i.section} ${i.label} ${i.text}`)
					.join('\n');
				const plain = EXPLAIN_LOCALES[tag].gist.point({ ...point, requestStated: true }, said);
				const first = plain && faithful(plain, grounded);
				if (first && !/^(?:in a test run|模拟显示)/i.test(first.text)) return first;
			}
			const line = text && faithful(text, cites);
			if (line) return line;
		}
		const kind = items.find((i) => i.section === 'Request' && i.label === 'Kind of request');
		if (!kind) return null;
		const to = items.find((i) => i.section === 'Request' && i.label === 'To');
		const text = EXPLAIN_LOCALES[tag].gist.request(kind.text, to?.text ?? '');
		return faithful(text, to ? [kind.id, to.id] : [kind.id]);
	}

	/** The first line names the main action: a passed line that does goes first, else the gist's sentence. */
	const leading = (lines: Statement[]): Statement[] => {
		const l = EXPLAIN_LOCALES[tag];
		const words = context.action ? l.actions[context.action] : undefined;
		const standing = context.standing ? l.standing[context.standing] : undefined;
		// A first line names the action and, when the main item is not usable, says so first.
		const leads = (t: string) =>
			(!words || words.test(t)) && (!standing || standing.test(t.split(/[,，;；:：。.]/)[0]));
		// The rules a first line must keep: the action, the other side, the standing, no qualifier.
		const LEAD_RULES = ['action_unsaid', 'standing_unsaid', 'run_misplaced', 'party_unsaid'];
		const leadsLine = (x: Statement) =>
			leads(x.text) &&
			!examineStatement({ text: x.text, cites: x.cites }, items, tag, 0, context).violations.some(
				(v) => LEAD_RULES.includes(v.rule)
			);
		if (leadsLine(lines[0])) return lines;
		const naming = lines.find(leadsLine);
		if (naming) return [naming, ...lines.filter((x) => x !== naming)];
		// The gist's sentence; for a swap whose return a kept line already gives, without it.
		const run = context.run ?? [];
		const said = lines.some((x) =>
			amountsIn(x.text).some((a) => run.some((r) => a.value === r || isTruncation(a.value, r)))
		);
		const line = fallbackLine(said);
		// The template restates the grant: a kept line restating it again (naming the same party
		// with the same action) is dropped, and so is one repeating the standing.
		const party = (context.party ?? []).map((x) => x.toLowerCase());
		const repeats = (x: Statement) =>
			(standing && standing.test(x.text)) ||
			(!!words && words.test(x.text) && party.some((p) => x.text.toLowerCase().includes(p)));
		return line && leadsLine(line)
			? [line, ...lines.filter((x) => !repeats(x))].slice(0, MAX_LINES)
			: lines;
	};

	/** A group's count, where no kept line gives it and there is room: the gist's own sentence. */
	const counted = (lines: Statement[]): Statement[] => {
		const counts = context.counts ?? [];
		if (counts.length === 0 || lines.length >= MAX_LINES) return lines;
		if (
			lines.some((l) =>
				counts.some((c) => new RegExp(`(?<![0-9.])${literal(String(c))}(?![0-9.])`).test(l.text))
			)
		) {
			return lines;
		}
		const point = gist.find((p) => (p.count ?? 1) > 1 && p.cites.length > 0);
		if (!point) return lines;
		const cites = groundOf(point);
		const names = cites.map((id) => `${byId.get(id)!.label} ${byId.get(id)!.text}`).join('\n');
		const text = EXPLAIN_LOCALES[tag].gist.group(point, names);
		if (!text) return lines;
		const { statement, violations } = examineStatement(
			{ text, cites },
			items,
			tag,
			lines.length,
			context
		);
		return violations.every((v) => v.style) ? [...lines, { ...statement, template: true }] : lines;
	};

	/** A control change beside the main item no kept line tells: its gist sentence, if there is room. */
	const controlled = (lines: Statement[]): Statement[] => {
		const who = (context.control ?? []).map((a) => a.toLowerCase());
		if (who.length === 0 || lines.length >= MAX_LINES) return lines;
		if (lines.some((l) => who.some((a) => l.text.toLowerCase().includes(a)))) return lines;
		const point = gist.find(
			(p) => p.kind === 'Control' && who.includes((p.party?.address ?? '').toLowerCase())
		);
		if (!point) return lines;
		const cites = groundOf(point);
		const names = cites
			.map((id) => `${byId.get(id)!.section} ${byId.get(id)!.label} ${byId.get(id)!.text}`)
			.join('\n');
		const text = EXPLAIN_LOCALES[tag].gist.point(point, names);
		if (!text) return lines;
		const holders = (text.match(/\b0x[0-9a-f]{40}/gi) ?? []).flatMap((a) => {
			const h = items.find((i) =>
				`${i.section} ${i.label} ${i.text}`.toLowerCase().includes(a.toLowerCase())
			);
			return h ? [h.id] : [];
		});
		const { statement, violations } = examineStatement(
			{ text, cites: [...new Set([...cites, ...holders])] },
			items,
			tag
		);
		return violations.every((v) => v.style) ? [...lines, { ...statement, template: true }] : lines;
	};

	/** The loop stopped early: what it shows is partial, marked so (never cached as final). */
	const finish = (why: Stop['why']): ExplainResultOf => {
		const out = finishOf(why);
		out.usage.stopped = why;
		return out;
	};
	const finishOf = (why: Stop['why']): ExplainResultOf => {
		// Under a brief, the screen already says the action: verified lines only, or none.
		if (brief) {
			if (passed.length > 0) {
				return { explanation: explanation(passed, false), usage: ledger.usage('accepted') };
			}
			if (outage) {
				throw ledger.fail('upstream', 'the model provider gave no answer in time', 'deadline');
			}
			return emptyResult();
		}
		if (passed.length > 0) {
			return {
				explanation: explanation(controlled(counted(leading(passed))), false),
				usage: ledger.usage('accepted')
			};
		}
		// A template alone is not sold for an outage: nothing was verified because a call failed.
		if (outage) {
			throw ledger.fail('upstream', 'the model provider gave no answer in time', 'deadline');
		}
		const line = fallbackLine();
		if (!line) {
			throw ledger.fail(
				'unfaithful',
				`no explanation could be made (${why})`,
				rejection ?? (why === 'time' ? 'deadline' : 'internal')
			);
		}
		return { explanation: explanation([line], true), usage: ledger.usage('degraded') };
	};

	const feedback = (problems: Violation[], raw: unknown) => {
		const lines = (raw as { lines?: { text?: string }[] } | undefined)?.lines;
		return JSON.stringify({
			accepted: false,
			how: 'Fix every problem and answer again with the whole JSON. Lines not named are accepted: keep them word for word. A line that cannot be fixed may simply be left out.',
			problems: problems.map((p) => {
				const m = p.statement && /^lines\[(\d+)\]$/.exec(p.statement);
				return {
					line: p.statement ?? 'whole answer',
					text: m ? lines?.[Number(m[1])]?.text : undefined,
					rule: p.rule,
					message: p.message
				};
			})
		});
	};

	// The called functions' readings: cached ones as they are; the others read now, verified,
	// and kept for the next request (a reading is request-independent).
	const readings = await readAll().catch(() => []);
	if (readings.length) {
		// With a verified reading of a function, the writer needs only its first lines (the
		// function, its modifiers, the revert sites): the reading carries the rest. The
		// verifier still sees whatever a line cites.
		const read = new Set(readings.map((r) => r.of));
		const deep = new Set(
			(options.source?.sections ?? [])
				.filter((sec) => read.has(`${sec.signature} of ${sec.name || sec.address}`))
				.flatMap((sec) => sec.pieces.filter((p) => p.rank > 1.5).map((p) => p.id))
		);
		first = writerMessage(
			items.filter((i) => !deep.has(i.id)),
			tag,
			gist,
			options.gaps ?? [],
			options.order ?? null,
			entitiesOf(gist, items),
			brief,
			options.briefSaid ?? [],
			readings
		);
	}

	async function readAll(): Promise<
		{ of: string; sentences: { text: string; cites: string[] }[] }[]
	> {
		const sections = (options.source?.sections ?? []).filter(
			// The code the call runs (a party's or a verifier's entry points are not "the function").
			(s) =>
				s.slice?.called &&
				s.pieces.length &&
				(s.role ?? 'called') !== 'party' &&
				s.role !== 'verifying'
		);
		const store = options.store ?? ISOLATE_STORE;
		const done = await Promise.all(
			sections.map(async (sec) => {
				const of = `${sec.signature} of ${sec.name || sec.address}`;
				let reading: Reading | null = sec.reading;
				if (!reading && options.readerModel) {
					const wasOutage = outage;
					reading = await readOne(sec).catch(() => null);
					outage = wasOutage;
					if (reading?.sentences.length) {
						await store.put(
							keys.reading(sec.chainId, sec.address, sec.matchId, sec.signature),
							reading,
							30 * 24 * 3600_000
						);
					}
				}
				if (!reading?.sentences.length) return null;
				const sentences = reading.sentences
					.map((s) => ({ text: s.text, cites: readingCites(sec, s.ranges) }))
					.filter((s) => s.cites.length);
				return sentences.length ? { of, sentences } : null;
			})
		);
		return done.filter((d): d is NonNullable<typeof d> => !!d);
	}

	/** One reading: the reader writes, code checks the cites and names, the verifier checks each sentence. */
	async function readOne(sec: SourceContext['sections'][number]): Promise<Reading | null> {
		// Only what the reading needs, nearest first (the called function, then its modifiers and
		// revert sites, then what it calls), within READER_PROMPT_TOKENS: whole files were 28 000
		// tokens of a $0.06 reading (round 10).
		const own = new Set<string>();
		let used = 0;
		for (const p of [...sec.pieces].sort((a, b) => a.rank - b.rank)) {
			const item = byId.get(p.id);
			if (!item) continue;
			const t = estimateTokens(`${item.label}\n${item.text}`);
			if (own.size && used + t > READER_PROMPT_TOKENS) continue;
			own.add(p.id);
			used += t;
		}
		const pieces = items.filter((i) => own.has(i.id));
		const messages: ChatMessage[] = [
			{ role: 'system', content: READER_SYSTEM },
			{ role: 'user', content: readerMessage(sec.signature, sec.name || sec.address, pieces) }
		];
		// The reader the run's budget covers: the preferred one, else the verifier's model (its
		// sentences are verified the same way, so a weaker reader can only find less), else none.
		const fits = (model: string) =>
			!options.budget ||
			options.budget.fits(
				worstCaseUsd({ model, messages, maxTokens: READER_MAX_OUT }) +
					worstCaseUsd({ model: verifierModel, messages, maxTokens: VERIFIER_MAX_TOKENS * 4 }),
				'other'
			);
		const model = fits(options.readerModel!)
			? options.readerModel!
			: fits(verifierModel)
				? verifierModel
				: null;
		if (!model) return null;
		const reply = await call('reader', 0, {
			model,
			messages,
			schema: { name: 'reading', schema: READING_SCHEMA },
			// Reading code is worth thinking about; some endpoints insist on it (the preferred reader).
			...(model === options.readerModel && { reasoning: 'low' as const }),
			maxTokens: READER_MAX_OUT,
			timeoutMs: callTimeout
		});
		const raw = parse(reply.message.content) as
			{ sentences?: { text?: unknown; cites?: unknown }[] } | undefined;
		const candidates = (raw?.sentences ?? [])
			.map((s) => ({
				text: typeof s.text === 'string' ? s.text.trim() : '',
				cites: Array.isArray(s.cites) ? s.cites.map(String).filter((id) => own.has(id)) : []
			}))
			.filter((s) => s.text && s.cites.length)
			.filter((s) => {
				const hay = s.cites.map((id) => byId.get(id)!.text).join('\n');
				return [...s.text.matchAll(CODE_NAME)]
					.map((m) => m[1] ?? m[2])
					.every((n) => new RegExp(`(?<![A-Za-z0-9_])${literal(n)}(?![A-Za-z0-9_])`).test(hay));
			})
			.slice(0, 4);
		if (!candidates.length) return null;
		const answer = await call('verifier', 0, {
			model: verifierModel,
			messages: [
				{ role: 'system', content: VERIFIER_BATCH_SYSTEM },
				{
					role: 'user',
					content: verifierBatchMessage(
						candidates.map((c) => ({ text: c.text, cited: c.cites.map((id) => byId.get(id)!) }))
					)
				}
			],
			schema: { name: 'verdicts', schema: VERDICTS_SCHEMA },
			maxTokens: VERIFIER_MAX_TOKENS * candidates.length,
			timeoutMs: callTimeout
		});
		const verdictsOf =
			(
				parse(answer.message.content) as
					{ verdicts?: { index?: number; entailed?: boolean; rolesOk?: boolean }[] } | undefined
			)?.verdicts ?? [];
		const kept = candidates.filter((_, k) =>
			verdictsOf.some((v) => v.index === k && v.entailed === true && v.rolesOk !== false)
		);
		const rangeOfId = new Map(sec.pieces.map((p) => [p.id, p.range]));
		return kept.length
			? {
					sentences: kept.map((c) => ({
						text: c.text,
						ranges: c.cites.map((id) => rangeOfId.get(id)!)
					})),
					model
				}
			: null;
	}

	if (topics.length) {
		first = `${topicBlock(topics, !!context.brief?.never, options.observer === true)}\n${first}`;
	} else if (options.mustSayFunction) {
		first = `This calls a function the card has no reading for, and its source is below: your FIRST line says what that function does with the user's assets (whom it pays and from where, what it grants or records), per the source, citing those S-items; leave it out only if the source does not say.\n${first}`;
	}
	const messages: ChatMessage[] = [
		{ role: 'system', content: WRITER_SYSTEM },
		{ role: 'user', content: first }
	];

	try {
		for (let turn = 1; turn <= maxTurns; turn++) {
			if (turn > 1 && timeLeft() < REVISION_MS) throw new Stop('time');
			if (ledger.tokens > maxTokens) throw new Stop('tokens');
			ledger.turns = turn;
			const reply = await call('writer', turn, {
				model: writerModel,
				messages,
				schema: topics.length
					? { name: 'topics', schema: TOPIC_SCHEMA }
					: { name: 'explanation', schema: EXPLANATION_SCHEMA },
				maxTokens: WRITER_MAX_TOKENS,
				timeoutMs: callTimeout,
				temperature: 0
			});
			messages.push({ role: 'assistant', content: reply.message.content });
			const raw = byTopic(parse(reply.message.content));
			const result = raw === undefined ? null : await submit(raw, turn);
			if (result && !Array.isArray(result)) {
				if (!result.lines.length) return emptyResult();
				return { explanation: result, usage: ledger.usage('accepted') };
			}
			// No JSON to review (unparsable, cut off): the writer's answer itself was refused.
			if (!result) refused = rejection = 'writer_rejected:malformed';
			// A topic line refused this turn keeps the rule it broke, for the usage record.
			for (const v of result ?? []) {
				const topic = lineTopics[Number(/^lines\[(\d+)\]$/.exec(v.statement ?? '')?.[1] ?? -1)];
				if (topic) unfilled.set(topic, `failed review: ${v.rule} (${v.message.slice(0, 120)})`);
			}
			messages.push({
				role: 'user',
				content: result
					? feedback(result, raw)
					: reply.finish === 'length'
						? 'The answer was cut off: answer again, shorter, with the whole JSON.'
						: 'Answer with the JSON only: {"lines": [{"text": "...", "cites": ["E…"]}]}.'
			});
		}
		throw new Stop('turns');
	} catch (error) {
		if (error instanceof Stop) return finish(error.why);
		// A call failed: with lines verified, show them; otherwise report the failure
		// (never a template alone, which would charge for an outage).
		if (error instanceof ExplainError && error.code === 'upstream' && passed.length > 0) {
			return finish('upstream');
		}
		throw error;
	}
}
