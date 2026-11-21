/**
 * Finds the glossary's terms in a text, for Simple mode: the text in
 * segments, a term's segment carrying its key. Each term is marked once per
 * text, at its first appearance; English matches whole words (a lowercase
 * form also capitalised, a name only as written).
 */
import { glossaryEn } from './en.ts';
import { glossaryZh } from './zh.ts';
import type { Glossary, Term } from './types.ts';

export const GLOSSARIES: Record<string, Glossary> = { en: glossaryEn, zh: glossaryZh };

export type Segment = { text: string; term?: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache: Record<string, RegExp> = {};

function patternOf(code: string): { re: RegExp; byForm: Record<string, string> } {
	const g = GLOSSARIES[code] ?? glossaryEn;
	const byForm: Record<string, string> = {};
	const forms: string[] = [];
	for (const [key, term] of Object.entries(g)) {
		for (const f of term.forms) {
			// A lowercase form also matches at the start of a sentence; a name (Safe, Permit2) only as written.
			const variants = f === f.toLowerCase() ? [f, f[0].toUpperCase() + f.slice(1)] : [f];
			for (const v of variants) {
				byForm[v] = key;
				forms.push(v);
			}
		}
	}
	forms.sort((a, b) => b.length - a.length);
	const body = forms.map(escape).join('|');
	cache[code] ??= new RegExp(code === 'en' ? `\\b(${body})\\b` : `(${body})`, 'g');
	return { re: cache[code], byForm };
}

/** Words too basic to underline in a headline: a reader knows them there from the context. */
export const PLAIN_IN_HEADLINE = new Set(['signature', 'simulation', 'nonce']);

/**
 * The text's segments, each glossary term marked (each term once, at most `limit`).
 * `keep(key)`: whether this term may be marked here (once per screen, never in a headline's basics).
 */
export function glossed(
	text: string,
	code: string,
	limit = 3,
	keep: (key: string) => boolean = () => true
): Segment[] {
	const { re, byForm } = patternOf(code);
	const out: Segment[] = [];
	const used = new Set<string>();
	let last = 0;
	re.lastIndex = 0;
	for (const m of text.matchAll(re)) {
		const key = byForm[m[0]];
		if (!key || used.has(key) || used.size >= limit || !keep(key)) continue;
		used.add(key);
		if (m.index > last) out.push({ text: text.slice(last, m.index) });
		out.push({ text: m[0], term: key });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ text: text.slice(last) });
	return out;
}

export const termOf = (key: string, code: string): Term | undefined =>
	(GLOSSARIES[code] ?? glossaryEn)[key];
