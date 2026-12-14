/**
 * One rule for the own-claim mark ("自报" / "own claim"), in one place: a token's symbol is marked
 * where the symbol shown came from the token itself (its `symbol()`), and never where a consulted
 * list names that address anywhere in the report (the same token is then a listed one, wherever
 * its symbol is shown). The card and the steps both ask here.
 */
import type { Report } from '#lib/core/inspect.ts';

const LISTED = new WeakMap<object, Set<string>>();

/** Every address a consulted list names somewhere in the report (an asset `from_list`, a card's token-list tag). */
export function listedAddresses(report: Report): Set<string> {
	const hit = LISTED.get(report);
	if (hit) return hit;
	const out = new Set<string>();
	const walk = (v: unknown) => {
		if (Array.isArray(v)) return v.forEach(walk);
		if (!v || typeof v !== 'object') return;
		const o = v as Record<string, unknown>;
		const a =
			typeof o.address === 'string' ? o.address : typeof o.token === 'string' ? o.token : null;
		if (a && o.from_list === true) out.add(a.toLowerCase());
		// A contract card a token list names (its `OnTokenList` tag).
		const tags = (o.context as { tags?: { kind?: string }[] } | undefined)?.tags;
		if (a && tags?.some((t) => t.kind === 'OnTokenList')) out.add(a.toLowerCase());
		for (const x of Object.values(o)) walk(x);
	};
	walk(report);
	LISTED.set(report, out);
	return out;
}

/**
 * Whether a symbol shown for `token` is marked as its own claim: `fromToken` says the symbol
 * shown is the token's own answer; a list naming the address anywhere in the report clears it.
 */
export function ownClaim(
	report: Report | null | undefined,
	token: string | null | undefined,
	fromToken: boolean | null | undefined
): boolean {
	if (!fromToken) return false;
	if (!report || !token) return true;
	return !listedAddresses(report).has(token.toLowerCase());
}

/** Text from a third party (a token's symbol, a descriptor's words) longer than this is cut, whole on asking. */
export const THIRD_PARTY_MAX = 64;

/**
 * Invisible and direction-changing characters, and look-alike controls (u23 F4): bidi
 * embeddings, overrides and isolates, zero-width and word joiners, the soft hyphen, the BOM, line
 * and paragraph separators, filler characters that render blank, the Mongolian vowel separator,
 * the combining grapheme joiner, and Unicode tag characters.
 */
const INVISIBLE =
	/[\u034f\u061c\u115f\u1160\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u2069\u3164\ufeff\uffa0\u00ad\u{e0000}-\u{e007f}]/gu;
const escape = (c: string) => {
	const cp = c.codePointAt(0)!;
	return cp > 0xffff ? `\\u{${cp.toString(16)}}` : `\\u${cp.toString(16).padStart(4, '0')}`;
};

/** Third-party text has characters that hide or reorder what is shown (`thirdParty`'s set). */
export const hasHidden = (text: string): boolean => {
	INVISIBLE.lastIndex = 0;
	const found = INVISIBLE.test(text);
	INVISIBLE.lastIndex = 0;
	return found;
};

/**
 * Third-party text as the page shows it: bidi controls and zero-width characters made visible as
 * escapes (they cannot reorder or hide what is around them), cut at `max` characters with its
 * whole kept for asking. With `blank` (u23 F4), a run of three or more empty lines, or of eight or
 * more spaces, is collapsed to one mark that says how much was collapsed (padding cannot push
 * the rest of the text out of sight).
 */
export function thirdParty(
	text: string,
	max = THIRD_PARTY_MAX,
	blank?: { lines: (n: number) => string; spaces: (n: number) => string }
): { shown: string; full: string; cut: boolean; cleaned: boolean; collapsed: boolean } {
	const cleaned = hasHidden(text);
	let full = text.replace(INVISIBLE, escape);
	let collapsed = false;
	if (blank) {
		full = full
			.replace(/(?:[ \t\u00a0\u3000]*\r?\n){3,}/g, (run) => {
				collapsed = true;
				return `\n${blank.lines((run.match(/\n/g) ?? []).length - 1)}\n`;
			})
			.replace(/[ \t\u00a0\u3000]{8,}/g, (run) => {
				collapsed = true;
				return ` ${blank.spaces(run.length)} `;
			});
	}
	const chars = [...full];
	const cut = chars.length > max;
	return {
		shown: cut ? `${chars.slice(0, max - 1).join('')}…` : full,
		full,
		cut,
		cleaned,
		collapsed
	};
}
