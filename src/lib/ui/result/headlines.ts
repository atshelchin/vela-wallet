/**
 * Each layer's one-line conclusion (≤ 12 words), for its collapsed row. The
 * core's `layers.<x>.headline` when it sends one; until then a count and,
 * where the layer has one, its heart: the decoded call (facts), the outcome
 * and the changes (simulation).
 */
import { ETHEREUM_DATA } from '#lib/hosts.ts';
import { perspectiveOf, type Perspective } from './perspective.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { own } from '#lib/locale/text/say.ts';
import { boundTables, num, type Raw, type Spec } from './bind.ts';
import { LAYER_EN } from './headlines.en.ts';
import { LAYER_ZH } from './headlines.zh.ts';
import { LAYER_ID } from './headlines.id.ts';
import { LAYER_VI } from './headlines.vi.ts';
import { LAYER_KO } from './headlines.ko.ts';
import { LAYER_JA } from './headlines.ja.ts';
import { LAYER_IT } from './headlines.it.ts';
import { LAYER_TR } from './headlines.tr.ts';
import { LAYER_ES_MX } from './headlines.es-MX.ts';
import { LAYER_FR } from './headlines.fr.ts';
import { LAYER_DE } from './headlines.de.ts';
import { LAYER_PT_BR } from './headlines.pt-BR.ts';
import { LAYER_ZH_HK } from './headlines.zh-HK.ts';
import { LAYER_RU } from './headlines.ru.ts';
import { LAYER_ZH_TW } from './headlines.zh-TW.ts';
import { inspectionRun } from '#lib/core/runs.ts';
import type { BriefLine, Report } from '#lib/core/inspect.ts';
import { briefOf, renderLine, tag, type BriefFormat } from '#lib/brief/index.ts';
import type { Layer, LayerKey } from './layers.ts';
import type { DigestGroup, DigestLabel, DigestWord } from './digest.ts';
import { reportPower } from './overview.ts';
import { nativeCoinOf, type CompareChain } from '../details/model.ts';
import { NATIVE_SYMBOL } from '../summary/simple.ts';
import { simpleOf } from '../i18n/simple/index.ts';

/** The digests' words (Contract 7): labels of ≤ 4 characters, values that are things. */
export interface DigestWords {
	label: Record<DigestLabel, string>;
	word: Record<DigestWord, string | ((channel: string | null) => string)>;
	group: { request: string; contract: string };
	you: string;
	/** Another account's assets (a Safe's), as the label of its changes. */
	assetsOf: (safe: boolean, short: string) => string;
	statements: (n: number) => string;
	/** How many items an order has ("41 项"). */
	items: (n: number) => string;
	/** A byte string's size ("2,624 字节"). */
	bytesOf: (n: number) => string;
	/** A long list's rest, as the control that opens it ("另有 38 个"), and closes it. */
	moreItems: (n: number) => string;
	less: string;
	/** A token's event and its balance change differ: by rounding, or (not rounding) a disagreement. */
	eventDiff: (e: {
		event: string;
		balance: string;
		difference: string;
		symbol: string | null;
		rounding: boolean;
	}) => string;
	created: (block: string | null, at: string | null) => string;
	txs: (n: number) => string;
	creator: string;
	copy: string;
	/** An argument's low 160 bits are the sender's address (`ArgNote::LowBitsAreTheSender`). */
	lowBitsSender: string;
	/** The argument table's value column: the decoded raw value (readings are its notes). */
	rawValue: string;
	/** An argument that is the sender itself (`ArgNote::TheSender`), as its note says it. */
	argYou: string;
}

export interface LayerWords {
	name: Record<LayerKey, string>;
	call: (contract: string, fn: string) => string;
	facts: (n: number) => string;
	fails: (why: string | null) => string;
	changes: (n: number) => string;
	noChange: string;
	notRun: string;
	noSim: string;
	declarations: (n: number) => string;
	interpretation: (n: number) => string;
	unknown: (n: number, generic: number) => string;
	none: string;
	more: (n: number) => string;
	generic: (n: number) => string;
	/**
	 * What the marks mean, one line each: a value's evidence grade (observed, simulated, inferred:
	 * a tick, a play mark, a bulb on the card's rows) and a step's state (● ◐, and ◌ while it is
	 * still checked), with a head for each set.
	 */
	legend: {
		rows: string;
		steps: string;
		fact: string;
		simulation: string;
		claim: string;
		interpretation: string;
		established: string;
		toRead: string;
		checking: string;
	};
	raw: string;
	notable: string;
	/** The declarations row for logos drawn from the data service's token list. */
	listing: string;
	/** The "?" that opens the legend. */
	legendAsk: string;
	/** The numbered steps (Contract 7). */
	steps: Record<LayerKey | 'compare', string>;
	established: string;
	toRead: string;
	/** ◐: what was not determined, in a few words from the step's own rows. */
	toReadWhat: (items: string[], more: number) => string;
	toReadCount: (n: number) => string;
	/** The report's status line: how many parts are still checked, and what waits on the reader. */
	status: (s: ReportStatus) => string;
	log: string;
	compareHead: (n: number) => string;
	/** A fact as an RPC returned it, not proven. */
	asRpc: string;
	/** A step whose parts are still being checked, in place of its headline. */
	checking: string;
	/** The step's statements as the core states them, collapsed. */
	all: (n: number) => string;
	/** A step with no digest of its own: its statements shown at once, under this head. */
	noDigest: (n: number) => string;
	digest: DigestWords;
	/** A group of statements' heading by its subject; `call` a call the titles do not word. */
	subject: Record<
		'request' | 'simulation' | 'signature' | 'chain' | 'gaps' | 'listing' | 'call',
		string
	>;
}

/** The logo service's host, from the one constant every URL to it is built from. */
const DATA_HOST = new URL(ETHEREUM_DATA).host;

const named = (c: string | null) => ({ named: !!c, c: c ?? undefined });

const SPEC = {
	call: (contract: string, fn: string) => ({ contract, fn }),
	facts: (n: number) => ({ n: num(n) }),
	fails: (why: string | null) => ({ known: !!why, why: why ?? undefined }),
	changes: (n: number) => ({ n: num(n) }),
	declarations: (n: number) => ({ n: num(n) }),
	interpretation: (n: number) => ({ n: num(n) }),
	unknown: (n: number, generic: number) => ({
		some: !!n,
		n: num(n || 0),
		limits: !!generic,
		g: num(generic || 0)
	}),
	more: (n: number) => ({ n: num(n) }),
	generic: (n: number) => ({ n: num(n) }),
	listing: () => ({ host: DATA_HOST }),
	// The first one or two things, and how many more (the total with them): the locale's template
	// joins them, and its plural selector counts them.
	toReadWhat: (items: string[], more: number) => ({
		first: own(items[0] ?? ''),
		second: items[1] != null ? own(items[1]) : undefined,
		hasSecond: items.length > 1,
		more,
		total: items.length + more
	}),
	toReadCount: (n: number) => ({ n: num(n) }),
	status: (s: ReportStatus) => ({
		parts: num(s.parts),
		network: !!s.needsNetwork,
		complete: s.complete !== false,
		sim: !!s.simNotRun,
		read: !!s.readsMissing,
		open: num(s.open ?? 0)
	}),
	compareHead: (n: number) => ({ n: num(n) }),
	all: (n: number) => ({ n: num(n) }),
	noDigest: (n: number) => ({ n: num(n) }),
	digest: {
		word: {
			reproduced: named,
			channelSays: named,
			byChannel: named,
			nameFromChannel: named
		},
		items: (n: number) => ({ n: num(n) }),
		// Grouped the locale's way ("2,624 字节").
		bytesOf: (n: number) => ({ n }),
		moreItems: (n: number) => ({ n: num(n) }),
		assetsOf: (safe: boolean, short: string) => ({ safe: !!safe, short }),
		statements: (n: number) => ({ n: num(n) }),
		eventDiff: (e: {
			event: string;
			balance: string;
			difference: string;
			symbol: string | null;
			rounding: boolean;
		}) => ({
			rounding: !!e.rounding,
			event: e.event,
			sym: !!e.symbol,
			symbol: e.symbol ?? undefined,
			balance: e.balance,
			difference: {
				parts: [{ kind: 'text' as const, text: e.difference }],
				count: Number(e.difference.replace(/[^\d]/g, ''))
			}
		}),
		created: (b: string | null, at: string | null) => ({
			block: !!b,
			b: b ?? undefined,
			both: !!b && !!at,
			time: !!at,
			at: at ?? undefined
		}),
		txs: (n: number) => ({ n })
	}
} satisfies Spec;

/** Each locale's step templates (`headlines.<key>.ts`); `listing` takes no value from the caller. */
export type LayerTemplates = Omit<Raw<LayerWords, typeof SPEC>, 'listing'> & { listing: string };

const RAW = {
	en: LAYER_EN,
	zh: LAYER_ZH,
	id: LAYER_ID,
	vi: LAYER_VI,
	ko: LAYER_KO,
	ja: LAYER_JA,
	it: LAYER_IT,
	tr: LAYER_TR,
	'es-MX': LAYER_ES_MX,
	fr: LAYER_FR,
	de: LAYER_DE,
	'pt-BR': LAYER_PT_BR,
	'zh-HK': LAYER_ZH_HK,
	ru: LAYER_RU,
	'zh-TW': LAYER_ZH_TW
} satisfies Record<LangKey, LayerTemplates>;
const bound = boundTables<Omit<LayerWords, 'listing'> & { listing: () => string }>(RAW, SPEC);
const BOUND = new Map<string, LayerWords>();

/** The steps' words in `code`, for `perspective` (default: the signer's). */
export const layerWordsOf = (code: LangKey, perspective: Perspective = 'signer'): LayerWords => {
	const id = `${code}\u0000${perspective}`;
	let w = BOUND.get(id);
	if (!w) {
		const b = bound(code, perspective);
		BOUND.set(id, (w = { ...b, listing: b.listing() }));
	}
	return w;
};

/** The signer's step words, per locale. */
export const LAYER_WORDS: Record<LangKey, LayerWords> = {
	en: layerWordsOf('en'),
	zh: layerWordsOf('zh'),
	id: layerWordsOf('id'),
	vi: layerWordsOf('vi'),
	ko: layerWordsOf('ko'),
	ja: layerWordsOf('ja'),
	it: layerWordsOf('it'),
	tr: layerWordsOf('tr'),
	'es-MX': layerWordsOf('es-MX'),
	fr: layerWordsOf('fr'),
	de: layerWordsOf('de'),
	'pt-BR': layerWordsOf('pt-BR'),
	'zh-HK': layerWordsOf('zh-HK'),
	ru: layerWordsOf('ru'),
	'zh-TW': layerWordsOf('zh-TW')
};

/**
 * The report's status (rows.ts `reportStatus`): parts still checked, a network to choose, and —
 * all checks run — whether the core calls the report complete (`overview.complete`, u23 F6) and,
 * when not, the first thing missing: the run, a read, or how many things about this request
 * stay undetermined.
 */
export interface ReportStatus {
	parts: number;
	needsNetwork: boolean;
	complete?: boolean;
	simNotRun?: boolean;
	readsMissing?: boolean;
	open?: number;
}

/** A layer's one-line conclusion. */
export function headlineOf(
	key: LayerKey,
	layer: Layer,
	report: Report,
	w: LayerWords,
	f?: BriefFormat
): string {
	if (layer.headline) return layer.headline;
	// The core's headline (Contract 6, round 17), by the head templates.
	if (layer.head && f) return renderLine(layer.head as BriefLine, f, 'head').text;
	const rows = layer.groups.flatMap((g) =>
		g.rows.map((r) => ({ ...r, subject: g.name ?? g.subject }))
	);
	switch (key) {
		case 'facts': {
			const call = rows.find((r) => r.label === 'Function');
			if (call?.value) return w.call(call.subject, call.value.replace(/\(.*$/, ''));
			return w.facts(layer.count);
		}
		case 'simulation': {
			const lead = briefOf(report)?.lead;
			if (lead && tag(lead.id) === 'Reverts') {
				const why = (lead.slots as { kind: string; text?: string }[]).find(
					(s) => s.kind === 'Revert'
				)?.text;
				return w.fails(why ?? null);
			}
			const sim = report.simulation;
			if (!sim) return w.noSim;
			if (tag(sim.status) !== 'Done') return w.notRun;
			const n = (sim.observed ?? []).filter((c) => c.signer).length;
			return n ? w.changes(n) : w.noChange;
		}
		case 'declarations':
			return w.declarations(layer.count);
		case 'interpretation':
			return w.interpretation(layer.count);
		case 'unknown':
			return w.unknown(layer.count - layer.generic.length, layer.generic.length);
	}
}

/**
 * The format a step's headline is rendered in: the chain's own native coin (the report's typed
 * chain, the view's chain list, the table of chains Elume names), never a hard-coded "ETH".
 */
export function layerFormatOf(
	report: Report,
	chainId: string,
	chains: readonly CompareChain[],
	code: string,
	intl: string
): BriefFormat {
	const native =
		nativeCoinOf(report, chainId || null, chains).symbol ??
		NATIVE_SYMBOL[chainId] ??
		simpleOf(code).native(null);
	return {
		code,
		intl,
		native,
		checking: false,
		nativeUnset: !chainId,
		nativeAlone: simpleOf(code).nativeAlone,
		perspective: perspectiveOf(report),
		power: reportPower(report)
	};
}

/** A step shows something of its own: a digest row that is not a placeholder, or statements. */
export function stepHasContent(key: LayerKey, layer: Layer, digest: readonly DigestGroup[]) {
	if (digest.some((g) => g.rows.some((r) => !r.pending))) return true;
	// A run still pending has nothing of its own yet (its every-run limits are not its result).
	if (key === 'simulation') return false;
	return layer.groups.some((g) => g.subject !== 'gaps' && g.rows.length > 0);
}

/**
 * A step's headline: once the step has content, its own line, refined in place while parts are
 * still checked (the step's head carries a small "checking" mark); "checking" in its place only
 * while there is nothing to show.
 */
export function stepHeadline(
	key: LayerKey,
	layer: Layer,
	digest: readonly DigestGroup[],
	checking: boolean,
	report: Report,
	w: LayerWords,
	f?: BriefFormat
): string {
	if (checking && !stepHasContent(key, layer, digest)) return w.checking;
	return headlineOf(key, layer, report, w, f);
}

/**
 * The inspection a report belongs to: the request as the page holds it (its text, chain and
 * block), else what the report states of it (its kind, its digests computed from its own bytes,
 * its chain). Every render of one inspection shares it; another request, chain or block does not.
 */
export function inspectionKey(
	report: Report,
	view?: { input?: string; chain?: string; at_block?: string } | null,
	run?: number
): string {
	const own = report as {
		method?: string;
		kind?: string;
		digests?: { rows?: { digest?: string }[] } | null;
		chain?: { id?: unknown } | null;
	};
	return JSON.stringify([
		// The run: the same request posted again (an embed) is another inspection (review 6, 16).
		run ?? inspectionRun(),
		view?.input ?? null,
		view?.chain ?? null,
		view?.at_block ?? null,
		own.method ?? null,
		own.kind ?? null,
		(own.digests?.rows ?? []).map((r) => r.digest ?? ''),
		own.chain?.id == null ? null : String(own.chain.id)
	]);
}

/**
 * Each step's headline across the renders of one inspection: once a step has shown a result, it
 * keeps showing its latest one while later parts are checked — never "检查中…" again — and is
 * refined in place when new content arrives. Another inspection (or locale) starts afresh.
 */
export class SteadyHeadlines {
	#inspection = '';
	#shown = new Map<LayerKey, string>();

	/** The step's headline, and whether it is only the "checking" placeholder. */
	of(
		inspection: string,
		key: LayerKey,
		layer: Layer,
		digest: readonly DigestGroup[],
		checking: boolean,
		report: Report,
		w: LayerWords,
		f?: BriefFormat
	): { text: string; placeholder: boolean } {
		const scope = `${inspection}\u0001${w.checking}`;
		if (scope !== this.#inspection) {
			this.#inspection = scope;
			this.#shown.clear();
		}
		if (checking && !stepHasContent(key, layer, digest)) {
			const before = this.#shown.get(key);
			return before
				? { text: before, placeholder: false }
				: { text: w.checking, placeholder: true };
		}
		const text = headlineOf(key, layer, report, w, f);
		this.#shown.set(key, text);
		return { text, placeholder: false };
	}
}
