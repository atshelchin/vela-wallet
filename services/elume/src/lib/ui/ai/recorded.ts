/**
 * A showcase case's recorded explanation, as the case page shows it: the recording in the page's
 * language (decision D6: never another language's text), and from it the plain sentence a live
 * run would show. One place, so the AI block, its tests and anything else that asks "does this
 * case show an AI sentence here" decide it the same way.
 */
import { briefOf, inPageLanguage, type Brief } from './brief.ts';
import { explains } from '#lib/explain/lang.ts';

/** A recorded explanation as a snapshot holds it, by locale key (`en`, `zh`). */
type Recordings =
	| Partial<Record<string, { explanation?: unknown; recordedAt?: string } | undefined>>
	| null
	| undefined;

/** The recording a page in `code` reads: its own language's, else the English one. */
export function recordingOf(
	all: Recordings,
	code: string
): { explanation: unknown; at: string | null } | null {
	const hit = all?.[code] ?? all?.en;
	return hit?.explanation ? { explanation: hit.explanation, at: hit.recordedAt ?? null } : null;
}

/** Whether a recording is written for a page in `code` (one that says no language is taken as so). */
export function isOwnRecording(explanation: unknown, code: string): boolean {
	const said = (explanation as { locale?: unknown } | null | undefined)?.locale;
	return said === undefined || said === code;
}

/**
 * The recording's explanation in `code`'s language, with its plain sentence; null when this page
 * shows none from it: a language the AI sentence is not written in, a recording in another
 * language, or one with no plain sentence in this language.
 */
export function recordedBrief(
	explanation: unknown,
	code: string
): (Brief & { plain: string }) | null {
	if (!explains(code) || !isOwnRecording(explanation, code)) return null;
	const brief = inPageLanguage(briefOf(explanation), code);
	return brief.plain ? { ...brief, plain: brief.plain } : null;
}
