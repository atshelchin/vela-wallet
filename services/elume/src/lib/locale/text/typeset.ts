/**
 * The typography pass: after a template's slots are filled, the locale's rules for the space
 * between words and marks, read from its registry row (never from its language code), so
 * zh-TW, zh-HK and ja get their own behaviour from their rows:
 *
 * - `cjkSpacing` (zh-CN, zh-TW, zh-HK): a space where a Han character meets a Latin letter or a
 *   digit at a boundary between parts, none around quotation marks, none between Han and Han;
 *   off for ja (no inserted space) and ko (a space before a particle is an error);
 * - `spaceBefore` (fr): the no-break space before `: ; ! ?` (U+00A0 before the colon, U+202F
 *   before the others), whatever space the template wrote;
 * - `quotes`: a third party's words in the locale's quotation marks;
 * - adjacent text parts joined.
 *
 * Templates never hand-space the locale's punctuation: the pass owns it (the gate's lint).
 */
import type { Part } from './part.ts';
import type { LocaleRow } from '../registry.ts';

const CJK = /[㐀-鿿]/;
const LATIN = /[A-Za-z0-9]/;
/** Is a boundary between Chinese and Latin text (or digits) that wants a space? */
/** A Latin text's last character: a letter, a digit, or the closing bracket of a signature ("f(uint256)"). */
const LATIN_END = /[A-Za-z0-9)\]]/;
const wantsSpace = (a: string, b: string) =>
	(CJK.test(a) && (LATIN.test(b) || b === '0')) || (LATIN_END.test(a) && CJK.test(b));

type Marks = readonly [string, string, ...string[]];
const LATIN_MARKS: Marks = ['“', '”'];

/**
 * The house convention in Chinese text: a space between a Chinese character and a Latin letter
 * or a digit, wherever a slot's value meets the template's words (a template need not write it).
 */
export function spaced(parts: Part[], quotes: Marks = LATIN_MARKS): Part[] {
	const lastChar = (p: Part) => (p.kind === 'quote' && !p.marked ? quotes[1] : p.text.slice(-1));
	const firstChar = (p: Part) => (p.kind === 'quote' && !p.marked ? quotes[0] : p.text.slice(0, 1));
	const out: Part[] = [];
	const isQuote = (p: Part | undefined) => p?.kind === 'quote' && !p.marked;
	for (const q of parts) {
		let p = q;
		const prev = out.at(-1);
		// No space between quotation marks and Chinese text.
		if (prev?.kind === 'text' && isQuote(p) && CJK.test(prev.text.trimEnd().slice(-1)))
			prev.text = prev.text.trimEnd();
		if (p.kind === 'text' && isQuote(prev) && CJK.test(p.text.trimStart().slice(0, 1)))
			p = { ...p, text: p.text.trimStart() };
		// No space between Chinese and Chinese where a slot meets the template's words: a template
		// spaces a slot it expects to be Latin ("按 {rpc} 返回"), and a nested one may be Chinese
		// ("Elume 的中继"), so "按 Elume 的中继 返回" becomes "按 Elume 的中继返回".
		if (prev && CJK.test(lastChar(prev)) && p.kind === 'text' && /^ +/.test(p.text)) {
			if (CJK.test(p.text.trimStart().slice(0, 1))) p = { ...p, text: p.text.trimStart() };
		}
		if (prev?.kind === 'text' && / +$/.test(prev.text) && CJK.test(firstChar(p))) {
			if (CJK.test(prev.text.trimEnd().slice(-1))) prev.text = prev.text.trimEnd();
		}
		if (prev && wantsSpace(lastChar(prev), firstChar(p))) {
			if (prev.kind === 'text') prev.text += ' ';
			else if (p.kind === 'text') {
				out.push({ ...p, text: ` ${p.text}` });
				continue;
			} else out.push({ kind: 'text', text: ' ' });
		}
		out.push({ ...p });
	}
	return out;
}

/** The locale's space before `: ; ! ?` in its own words (French), whatever the template wrote. */
export function punctuated(text: string, before: LocaleRow['spaceBefore']): string {
	let t = text;
	for (const [mark, space] of Object.entries(before)) {
		const re =
			mark === ':'
				? /[ \u00a0\u202f]*:(?=[\s\u00a0\u202f]|$)/g
				: new RegExp(`[ \\u00a0\\u202f]*\\${mark}`, 'g');
		t = t.replace(re, `${space}${mark}`);
	}
	return t;
}

/** The pass, for one locale's row: spacing, punctuation, then adjacent text parts as one. */
export function typeset(parts: Part[], row: LocaleRow): Part[] {
	const spacedParts = row.cjkSpacing ? spaced(parts, row.quotes) : parts;
	const marks = Object.keys(row.spaceBefore).length;
	return spacedParts.reduce<Part[]>((acc, q) => {
		const p = marks && q.kind === 'text' ? { ...q, text: punctuated(q.text, row.spaceBefore) } : q;
		const last = acc.at(-1);
		if (p.kind === 'text' && last?.kind === 'text') last.text += p.text;
		else acc.push({ ...p });
		return acc;
	}, []);
}

/** A third party's words in the locale's quotation marks. */
export const quotedIn = (row: LocaleRow, text: string) => `${row.quotes[0]}${text}${row.quotes[1]}`;
