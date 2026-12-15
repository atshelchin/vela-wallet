/**
 * An AI line's code names, as the model writes them (`minReturn`): each backticked span a
 * code span, without its backticks. Nothing else is read (no markdown); a backtick with no
 * closing one stays text. The pieces are text, rendered as text (never HTML).
 */
import type { ExplainKey } from '#lib/explain/lang.ts';

export interface Piece {
	text: string;
	code: boolean;
}

export function codeSpans(text: string): Piece[] {
	const out: Piece[] = [];
	let rest = text;
	for (;;) {
		const open = rest.indexOf('`');
		const close = open < 0 ? -1 : rest.indexOf('`', open + 1);
		if (open < 0 || close < 0 || close === open + 1) {
			if (rest) out.push({ text: rest, code: false });
			return out;
		}
		if (open > 0) out.push({ text: rest.slice(0, open), code: false });
		out.push({ text: rest.slice(open + 1, close), code: true });
		rest = rest.slice(close + 1);
	}
}

/**
 * Straight double quotes around words in a Chinese line, as the rest of the page writes them
 * (“…”); other locales, and an unpaired quote, as written.
 */
export function localQuotes(text: string, locale: ExplainKey | null | undefined): string {
	const marks = locale ? QUOTES[locale] : null;
	if (!marks) return text;
	return text.replace(/"([^"\n]+)"/g, `${marks[0]}$1${marks[1]}`);
}

/** The marks a line's straight double quotes are shown with (the page's own style), per language. */
const QUOTES = {
	en: null,
	zh: ['“', '”'],
	// (Corner brackets, as escapes: this shared file is not a zh-TW text table, terms.spec.ts.)
	'zh-TW': ['\u300c', '\u300d']
} satisfies Record<ExplainKey, readonly [string, string] | null>;

/** A piece of an AI sentence: text, or an address (full, as the report gives it). */
export interface AddressPiece {
	text: string;
	/** The full address this piece names (shown short, the full one a tap away); null: text. */
	address: string | null;
}

const FULL = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g;
/** A full address, or a short one as the model or the server's facts write it (`0x1Db9…FCF4`). */
const ANY_ADDRESS =
	/\b0x(?:[0-9a-fA-F]{40}(?![0-9a-fA-F])|([0-9a-fA-F]{4,8})(?:…|\.{3})([0-9a-fA-F]{4,8})(?![0-9a-zA-Z]))/g;

/**
 * Every distinct address the report states, as it states it (its checksummed spelling where it
 * has one), for `addressPieces` to resolve a short form against.
 */
export function addressesOf(report: unknown): string[] {
	let json: string;
	try {
		json = JSON.stringify(report) ?? '';
	} catch {
		return [];
	}
	const byLower = new Map<string, string>();
	for (const a of json.match(FULL) ?? []) {
		const k = a.toLowerCase();
		const had = byLower.get(k);
		// The mixed-case (checksummed) spelling wins over an all-lowercase one.
		if (!had || (had === k && a !== k)) byLower.set(k, a);
	}
	return [...byLower.values()];
}

/**
 * `text` split around the addresses it names: a full address, and a short one that exactly one
 * of `known` fits (its first and last digits), each as that full address, so the sentence shows
 * it as the card does (`Addr`: six and six, the full one a tap away). A short form that fits
 * none, or more than one (two look-alikes), stays text as written: never guessed.
 */
export function addressPieces(text: string, known: readonly string[]): AddressPiece[] {
	const out: AddressPiece[] = [];
	let at = 0;
	for (const m of text.matchAll(ANY_ADDRESS)) {
		const fits =
			m[1] === undefined
				? [m[0]]
				: known.filter((a) => {
						const k = a.toLowerCase();
						return k.slice(2).startsWith(m[1].toLowerCase()) && k.endsWith(m[2].toLowerCase());
					});
		const address = fits.length === 1 ? fits[0] : null;
		if (!address) continue;
		if (m.index > at) out.push({ text: text.slice(at, m.index), address: null });
		out.push({ text: m[0], address });
		at = m.index + m[0].length;
	}
	if (at < text.length) out.push({ text: text.slice(at), address: null });
	return out;
}
