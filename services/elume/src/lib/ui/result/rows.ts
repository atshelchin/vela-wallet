/**
 * The steps' statement rows as the page shows them, in one place for the component and the
 * tests: what is not known moved into the step it concerns, each row's label and value in the
 * reader's language where the shell can word it (typed details, fixed text, request facts),
 * and whether what is left is the core's English ("原文").
 */
import { perspectiveOf } from './perspective.ts';
import type { Report } from '#lib/core/inspect.ts';
import { coreTitle } from '#lib/brief/titles/index.ts';
import { quotedIn } from '#lib/locale/text/typeset.ts';
import { msgText } from '../msg/render.ts';
import { DEFAULT_LOCALE, localeOfKey, rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import { aside } from '#lib/locale/numbers.ts';
import { readsCoreLanguage } from './source.ts';
import { tag } from '#lib/brief/index.ts';
import type { Layer, LayerKey, Row } from './layers.ts';
import { detailOf } from './details.ts';
import { valueOf } from './values.ts';
import { answeredByFact } from './answered.ts';
import { needsChain } from '../report/network.ts';
import { gather } from '../report/gather.ts';
import type { ReportStatus } from './headlines.ts';

export const GAPS = 'gaps';

/** Which step a not-known statement belongs to, by what it concerns. */
export const stepOfSubject = (subject: string): LayerKey =>
	subject === 'simulation' ? 'simulation' : subject.startsWith('token:') ? 'declarations' : 'facts';

/** The unknown layer's rows, moved into their steps under "not established", each with its reason. */
export function placeUnknowns(all: Record<LayerKey, Layer>): Record<LayerKey, Layer> {
	const u = all.unknown;
	const out = { ...all };
	for (const g of u.groups) {
		const k = stepOfSubject(g.subject);
		const L = out[k];
		const gaps = L.groups.find((x) => x.subject === GAPS);
		const rows = g.rows;
		out[k] = {
			...L,
			groups: gaps
				? L.groups.map((x) => (x.subject === GAPS ? { ...x, rows: [...x.rows, ...rows] } : x))
				: [...L.groups, { subject: GAPS, name: null, rows }],
			count: L.count + rows.length
		};
	}
	// What holds for every run: the simulation's own quiet line.
	if (u.generic.length)
		out.simulation = {
			...out.simulation,
			generic: [...out.simulation.generic, ...u.generic],
			count: out.simulation.count + u.generic.length
		};
	return out;
}

/**
 * The steps' rows, less every generic statement a typed fact on the page already answers
 * (`answeredByFact`): one rule, applied here once.
 */
export function stepLayers(report: Report, all: Record<LayerKey, Layer>): Record<LayerKey, Layer> {
	const placed = placeUnknowns(all);
	const keep = (r: Row) => answeredByFact(report, r) !== 'hide';
	return Object.fromEntries(
		Object.entries(placed).map(([k, L]) => {
			const groups = L.groups.map((g) => ({ ...g, rows: g.rows.filter(keep) }));
			const generic = L.generic.filter(keep);
			const count = groups.reduce((n, g) => n + g.rows.length, 0) + generic.length;
			return [k, { ...L, groups, generic, count }];
		})
	) as Record<LayerKey, Layer>;
}

/**
 * Words of the core's English: a lowercase word standing alone ("none", "succeeds"), or a phrase.
 * Identifiers (`eth_sendTransaction`, `minReturn`), symbols, numbers and hex are values, not prose.
 */
export function isEnglish(text: string | null | undefined): boolean {
	if (!text) return false;
	const plain = text
		.replace(/0x[0-9a-fA-F…]+/g, ' ')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/`[^`]*`/g, ' ');
	return /(^|[^\w.@/-])[a-z]{2,}(?=$|[^\w(/-])/.test(plain) || /[A-Z][a-z]+ [a-z]{2,}/.test(plain);
}

export interface Shown {
	text: string;
	lang: string;
	/** The core's English, shown as it is (marked "原文" outside English). */
	original: boolean;
}

export interface WordedRow {
	label: Shown;
	/** The row's value or detail as shown (null: none). */
	value: Shown | null;
}

/** A row's label and value as the page shows them, in `code` where the shell can word them. */
export function wordRow(r: Row, code: LangKey, intl: string, report?: Report | null): WordedRow {
	// A descriptor's intent: its author's words, quoted as they are (the Quote treatment), never a
	// title of the core's to translate.
	// A title that speaks to the one about to sign is said of the sender for a reader of a
	// transaction entered by its hash: the perspective is a selector in the locale's templates
	// (`{@who|signer:…|observer:…}`) and the titles' observer tables, never a rewrite of the text.
	const who = perspectiveOf(report);
	const t = r.local
		? { text: r.label, lang: intl, original: false }
		: r.labelMsg
			? { text: msgText(r.labelMsg, code, intl, { who }), lang: intl, original: false }
			: r.quotedLabel
				? { text: quotedIn(rowOfKey(code), r.label), lang: 'en', original: false }
				: coreTitle(r.label, code, intl, who);
	const label: Shown = {
		text: t.text,
		lang: t.lang,
		original: !readsCoreLanguage(code) && t.original && isEnglish(t.text)
	};
	const answered = report ? answeredByFact(report, r) : null;
	const replaced = answered && answered !== 'hide' ? answered[code] : null;
	// The core's message where it sends one (as the steps show it, Layers.svelte), then its typed
	// detail, then its English value worded by the values table.
	const worded =
		replaced ??
		(r.msg ? msgText(r.msg, code, intl, { who }) : null) ??
		detailOf(r.coreTitle ?? r.label, r.value ?? r.detail, r.typed, code, intl, report) ??
		valueOf(r, code, intl, who);
	if (worded) return { label, value: { text: worded, lang: intl, original: false } };
	const raw = r.value ?? null;
	if (!raw) return { label, value: null };
	return {
		label,
		value: { text: raw, lang: 'en', original: !readsCoreLanguage(code) && isEnglish(raw) }
	};
}

/** A row the page shows without opening the step's log ("全部 N 条"): not established, or a step with no digest. */
export interface ShownRow {
	step: LayerKey;
	row: Row;
	worded: WordedRow;
	/** In sight once the step is open (a gap, or a step with no digest); else inside its log. */
	inSight: boolean;
}

/** Every statement row of a report, per step, as the page words it. */
export function shownRows(
	report: Report,
	layers: Record<LayerKey, Layer>,
	digestLength: (k: LayerKey) => number,
	code: LangKey,
	intl: string
): ShownRow[] {
	const out: ShownRow[] = [];
	for (const step of ['facts', 'simulation', 'declarations', 'interpretation'] as LayerKey[]) {
		const L = layers[step];
		const gaps = L.groups.find((g) => g.subject === GAPS);
		const stated = L.groups.filter((g) => g.subject !== GAPS);
		const total = stated.reduce((n, g) => n + g.rows.length, 0) + L.generic.length;
		const rawOnly = !digestLength(step) && !gaps && total > 0;
		for (const r of gaps?.rows ?? [])
			out.push({ step, row: r, worded: wordRow(r, code, intl, report), inSight: true });
		for (const r of [...stated.flatMap((g) => g.rows), ...L.generic])
			out.push({ step, row: r, worded: wordRow(r, code, intl, report), inSight: rawOnly });
	}
	return out;
}

/** The basis kind of a row (for its "原文" mark: an inconclusive one is the core's reason). */
export const basisKind = (r: Row) => tag(r.basis);

/** The run's outcome words that mean it did not run (an off-chain signature never runs: not one). */
const NOT_RUN = new Set(['noChain', 'notRun', 'skipped', 'inconclusive']);

export type StepStateKind = 'checking' | 'toRead' | 'established';

/**
 * A step's state mark: ◌ still checked, ◐ something not determined or worth reading (and what, in
 * a few words from the step's own rows: their titles in the reader's language), ● done.
 */
export function stepState(
	key: LayerKey,
	L: Layer,
	digest: readonly {
		rows: readonly { grade: unknown; pending?: boolean; id: string; values: readonly unknown[] }[];
	}[],
	checking: boolean,
	code: LangKey,
	intl: string,
	w: {
		notRun: string;
		toReadWhat: (items: string[], more: number) => string;
		toReadCount: (n: number) => string;
	}
): { state: StepStateKind; what: string | null } {
	if (checking) return { state: 'checking', what: null };
	const rows = [
		...(L.groups.find((g) => g.subject === GAPS)?.rows ?? []),
		...L.groups.filter((g) => g.subject !== GAPS).flatMap((g) => g.rows.filter((r) => r.notable))
	];
	// The run did not happen (no network, skipped): said as such.
	const notRun =
		key === 'simulation' &&
		digest.some((g) =>
			g.rows.some(
				(r) =>
					r.id === 'outcome' &&
					!r.pending &&
					NOT_RUN.has(String((r.values[0] as { word?: unknown } | undefined)?.word))
			)
		);
	if (!rows.length && !notRun) return { state: 'established', what: null };
	const words: string[] = notRun ? [w.notRun] : [];
	let untold = 0;
	for (const r of rows) {
		const l = wordRow(r, code, intl).label;
		if (l.original) untold++;
		else if (!words.includes(l.text)) words.push(l.text);
	}
	if (!words.length) return { state: 'toRead', what: w.toReadCount(untold) };
	// A few words: the first, and the second only when both stay short.
	const shown =
		words.length > 1 && [...words[0], ...words[1]].length <= 20
			? words.slice(0, 2)
			: words.slice(0, 1);
	return { state: 'toRead', what: w.toReadWhat(shown, words.length - shown.length + untold) };
}

/** The report's status line: the parts still checked (as the steps count them), and a missing network. */
export function reportStatus(report: Report, pending: ReadonlySet<string>): ReportStatus {
	const sim = report.simulation as { status?: unknown; skipped?: unknown } | null | undefined;
	const ov = (report as { overview?: { complete?: boolean } | null }).overview;
	const g = gather(report);
	const brief = (report as { brief?: { unknown?: { generic?: boolean }[] } | null }).brief;
	// No network yet: never "complete", whether the run says so (NoChain) or the request does (D6).
	// Otherwise the core's own `overview.complete` (u23 F6), and what is missing when it is false.
	return {
		parts: pending.size,
		needsNetwork: (!!sim && tag(sim.status) === 'NoChain') || needsChain(report),
		complete: ov?.complete !== false,
		simNotRun: g.notRun.some((n) => n.what === 'simulated'),
		readsMissing: g.notRun.some((n) => n.what !== 'simulated'),
		// Things not determined: those specific to this request, else every one the brief lists.
		open:
			(brief?.unknown ?? []).filter((u) => u.generic !== true).length ||
			(brief?.unknown ?? []).length
	};
}

/** A nonce as wallets show it: decimal, its hex beside it ("1900848（0x1d0130）"). */
export const nonceText = (v: string, code: LangKey) =>
	/^0x[0-9a-fA-F]+$/.test(v)
		? `${BigInt(v).toString()}${aside(localeOfKey(code) ?? DEFAULT_LOCALE, v)}`
		: v;
