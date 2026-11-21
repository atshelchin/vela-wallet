/**
 * An explanation as the one to three short lines the main screen shows,
 * plus how many of the report's risks and unknowns they do not convey.
 * Read defensively: the server's shape is `lines` (1..3); the earlier
 * what/now/later/notes and headline/effects/abilities shapes still read,
 * as their first three sentences.
 */
import type { BasisKind } from '#lib/explain/types.ts';

export interface Sentence {
	text: string;
	cites: string[];
	basis: BasisKind;
	/** The report's own wording (the core's words, or the gist's fixed sentence), not the model's. */
	verbatim: boolean;
	/** The server could not render it in the reader's language: its English, as it is (`fallback`). */
	fallback: boolean;
}

export interface Brief {
	locale: string;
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
		fallback: s.fallback === true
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
	return {
		locale: typeof e.locale === 'string' ? e.locale : 'en',
		// One to three short lines, whatever the shape.
		sentences: sentences.filter((s): s is Sentence => s !== null).slice(0, 3),
		more,
		degraded: e.degraded === true,
		model: typeof e.model === 'string' ? e.model : ''
	};
}
