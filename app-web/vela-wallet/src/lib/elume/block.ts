/**
 * Spec 110 I2 — what the explained block draws, from where it stands. Pure:
 * the sheet hands in the account's state, the block's outcome and the words.
 *
 * **Folded so the short sheet stays short.** On the form the block is at
 * most one quiet line: the offer to sign in ("Explain with Elume", with the
 * one-line notice of what Elume will see), or, once, that Elume will
 * explain the request when SignThis opens. Its words appear on the waiting
 * status, which has the room — the form gave way to it, and the person reads
 * it beside SignThis's window: Elume's one-sentence summary open, its other
 * lines (at most three) behind one closed "More from Elume", each with its
 * grade, and "Read it on Elume" for the rest. What Elume says to watch is a
 * warning line of its own, Elume's, which holds nothing.
 */
import { elumeExplainedRisk, type ElumeGrade, type ElumeLine } from './core';
import type { ElumeBlockOutcome } from './explain.svelte';

export { ELUME_KEYS, type ElumeMessages } from './messages';
import type { ElumeMessages } from './messages';

export interface ElumeViewLine {
	text: string;
	grade: ElumeGrade;
	gradeLabel: string;
}

export type ElumeBlockView =
	/** The form, signed out: the one offer, and what Elume will see. */
	| { kind: 'offer'; action: string; note: string; busy: boolean; failed: string | null }
	/** The form, just signed in: one quiet line. */
	| { kind: 'note'; text: string }
	/** The waiting status: asked, not answered. */
	| { kind: 'waiting'; text: string }
	/** Elume's words, Elume's grades. */
	| {
			kind: 'shown';
			says: string;
			plain: ElumeViewLine | null;
			lines: ElumeViewLine[];
			more: string;
			warning: string | null;
			tone: 'calm' | 'caution';
			read: { label: string; url: string };
	  }
	/** No words: a line, and the free link out. */
	| { kind: 'link'; text: string | null; read: { label: string; url: string } };

export interface ElumeBlockInput {
	/** The sheet's form, or its waiting status (SignThis has the request). */
	surface: 'form' | 'status';
	signedIn: boolean;
	signingIn: boolean;
	failed: boolean;
	justSignedIn: boolean;
	waiting: boolean;
	outcome: ElumeBlockOutcome | null;
}

function gradeLabel(grade: ElumeGrade, m: ElumeMessages): string {
	switch (grade) {
		case 'fact':
			return m.gradeFact;
		case 'simulation':
			return m.gradeSimulation;
		case 'inference':
			return m.gradeInference;
		case 'claim':
			return m.gradeClaim;
		default:
			return m.gradeInconclusive;
	}
}

const line = (l: ElumeLine, m: ElumeMessages): ElumeViewLine => ({
	text: l.text,
	grade: l.grade,
	gradeLabel: gradeLabel(l.grade, m)
});

/** The block, or nothing. */
export function elumeBlockView(input: ElumeBlockInput, m: ElumeMessages): ElumeBlockView | null {
	if (input.surface === 'form') {
		if (input.signingIn) {
			return { kind: 'offer', action: m.signingIn, note: m.privacy, busy: true, failed: null };
		}
		if (input.signedIn) return input.justSignedIn ? { kind: 'note', text: m.armed } : null;
		return {
			kind: 'offer',
			action: m.explain,
			note: m.privacy,
			busy: false,
			failed: input.failed ? m.signInFailed : null
		};
	}
	if (input.waiting) return { kind: 'waiting', text: m.waiting };
	const outcome = input.outcome;
	if (outcome === null) return null;
	const read = (url: string) => ({ label: m.read, url });
	switch (outcome.kind) {
		case 'shown': {
			const risk = elumeExplainedRisk('normal', outcome.warnings);
			return {
				kind: 'shown',
				says: m.says,
				plain: outcome.plain === null ? null : line(outcome.plain, m),
				lines: outcome.lines.map((l) => line(l, m)),
				more: m.more,
				warning: outcome.warnings > 0 ? m.watch : null,
				tone: risk === 'caution' || risk === 'danger' ? 'caution' : 'calm',
				read: read(outcome.handoff)
			};
		}
		case 'nothing':
			return { kind: 'link', text: m.nothing, read: read(outcome.handoff) };
		case 'payment':
			return {
				kind: 'link',
				text: outcome.reason === 'no_points' ? m.noPoints : m.noPlan,
				read: read(outcome.handoff)
			};
		case 'sign_in':
			return { kind: 'link', text: m.signedOut, read: read(outcome.handoff) };
		case 'signed_out':
			return { kind: 'link', text: null, read: read(outcome.handoff) };
		default:
			// A fingerprint that does not match, and every quiet ending: nothing.
			return null;
	}
}
