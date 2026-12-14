/**
 * An explanation as the one to three short lines the main screen shows,
 * plus how many of the report's risks and unknowns they do not convey.
 * Read defensively: the server's shape is `lines` (1..3); the earlier
 * what/now/later/notes and headline/effects/abilities shapes still read,
 * as their first three sentences.
 */
import type { BasisKind } from '#lib/explain/types.ts';
import { CANONICAL, foreignIn, type ExplainKey } from '#lib/explain/lang.ts';

export interface Sentence {
	text: string;
	cites: string[];
	basis: BasisKind;
	/** The report's own wording (the core's words, or the gist's fixed sentence), not the model's. */
	verbatim: boolean;
	/** The server could not render it in the reader's language: its English, as it is (`fallback`). */
	fallback: boolean;
	/** The card's interpretation the line's cited source contradicts (both are shown). */
	conflict?: string;
	/** Whose source a source line reads ("Disperse at 0x…, as Sourcify serves it"). */
	source?: string;
}

export interface Brief {
	locale: string;
	/**
	 * The plain paragraph ("In plain words", 大白话): the card's facts said in one connected
	 * thought, checked for support; shown above the supplement lines, graded 推断 / Inference.
	 */
	plain: string | null;
	/** What the sentence rests on (the Basis view): each row's kind, evidence ids, and source line. */
	support: {
		kind: 'card' | 'simulation' | 'source';
		cites: string[];
		line?: number;
		/** Which of the card's answers the row is (call k of a batch: k). */
		answer?: 'what' | 'now' | 'later' | number;
	}[];
	sentences: Sentence[];
	/** The report's items the sentences leave out, counted by code; `null`: not said. */
	more: { risks: number; unknowns: number } | null;
	degraded: boolean;
	model: string;
}

const BASES: BasisKind[] = ['Verified', 'Rpc', 'Claim', 'Simulated', 'Inference', 'Inconclusive'];

function sentence(value: unknown): Sentence | null {
	if (!value || typeof value !== 'object') return null;
	const s = value as Record<string, unknown>;
	if (typeof s.text !== 'string' || !s.text.trim()) return null;
	return {
		text: s.text,
		// Each item once: a cite repeated in a sentence is one chip, never two.
		cites: Array.isArray(s.cites)
			? [...new Set(s.cites.filter((c): c is string => typeof c === 'string'))]
			: [],
		basis: BASES.includes(s.basis as BasisKind) ? (s.basis as BasisKind) : 'Inconclusive',
		verbatim: s.verbatim === true || s.template === true,
		fallback: s.fallback === true,
		...(typeof s.source === 'string' && s.source ? { source: s.source } : {}),
		...(typeof (s.conflict as { card?: unknown } | undefined)?.card === 'string'
			? { conflict: (s.conflict as { card: string }).card }
			: {})
	};
}

const list = (value: unknown): Sentence[] =>
	Array.isArray(value) ? value.map(sentence).filter((s): s is Sentence => s !== null) : [];

const count = (value: unknown) =>
	typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

export function briefOf(explanation: unknown): Brief {
	const e = (explanation && typeof explanation === 'object' ? explanation : {}) as Record<
		string,
		unknown
	>;
	const sentences = Array.isArray(e.lines)
		? list(e.lines)
		: 'what' in e
			? [sentence(e.what), sentence(e.now), sentence(e.later), ...list(e.notes)]
			: [sentence(e.headline), ...list(e.effects), ...list(e.abilities)];
	const more =
		e.more && typeof e.more === 'object'
			? {
					risks: count((e.more as Record<string, unknown>).risks),
					unknowns: count((e.more as Record<string, unknown>).unknowns)
				}
			: null;
	const plain =
		e.plain &&
		typeof e.plain === 'object' &&
		typeof (e.plain as { text?: unknown }).text === 'string'
			? (e.plain as { text: string }).text.trim() || null
			: null;
	const rawSupport = (e.plain as { support?: unknown } | undefined)?.support;
	const support = Array.isArray(rawSupport)
		? rawSupport.flatMap((r) => {
				const x = r as { kind?: unknown; cites?: unknown; line?: unknown; answer?: unknown };
				const answer: Brief['support'][number]['answer'] =
					x.answer === 'what' || x.answer === 'now' || x.answer === 'later'
						? x.answer
						: typeof x.answer === 'number' && Number.isInteger(x.answer) && x.answer > 0
							? x.answer
							: undefined;
				const kind: Brief['support'][number]['kind'] | null =
					x.kind === 'card' || x.kind === 'simulation' || x.kind === 'source' ? x.kind : null;
				const cites = Array.isArray(x.cites)
					? x.cites.filter((c): c is string => typeof c === 'string')
					: [];
				return kind && cites.length
					? [
							{
								kind,
								cites,
								...(typeof x.line === 'number' && { line: x.line }),
								...(answer !== undefined && { answer })
							}
						]
					: [];
			})
		: [];
	const locale = typeof e.locale === 'string' ? e.locale : 'en';
	return {
		locale,
		plain,
		support,
		// One to three short lines, whatever the shape. A line the server could not render in the
		// explanation's language (an English `fallback`, kept by an older stored or recorded
		// result) is never shown on another language's page (decision D6).
		sentences: sentences
			.filter((s): s is Sentence => s !== null && !(s.fallback && locale !== CANONICAL))
			.slice(0, 3),
		more,
		degraded: e.degraded === true,
		model: typeof e.model === 'string' ? e.model : ''
	};
}

/**
 * `brief` with only what is written in `code`'s language (lang.ts `foreignIn`): a plain
 * sentence or a line in another language is taken out, never shown on this page (a stored
 * result, the session's cache, a recording made for another page).
 */
export function inPageLanguage(brief: Brief, code: ExplainKey): Brief {
	const own = (t: string) => !foreignIn(t, code);
	return {
		...brief,
		plain: brief.plain && own(brief.plain) ? brief.plain : null,
		// Marked, not removed: a support row points at its sentence by position (and a marked
		// sentence is never shown, as an English fallback is not).
		sentences: brief.sentences.map((s) => (own(s.text) ? s : { ...s, fallback: true }))
	};
}
