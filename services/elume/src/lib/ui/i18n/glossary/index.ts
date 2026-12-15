/**
 * Finds the glossary's terms in a text, for Simple mode: the text in
 * segments, a term's segment carrying its key. Each term is marked once per
 * text, at its first appearance; whole words where the locale delimits words
 * (the registry's `wordBoundaries`: a lowercase form also capitalised, a name
 * only as written).
 */
import { glossaryEn } from './en.ts';
import { glossaryZh } from './zh.ts';
import { glossaryId } from './id.ts';
import { glossaryVi } from './vi.ts';
import { glossaryKo } from './ko.ts';
import { glossaryJa } from './ja.ts';
import { glossaryIt } from './it.ts';
import { glossaryTr } from './tr.ts';
import { glossaryEsMx } from './es-MX.ts';
import { glossaryFr } from './fr.ts';
import { glossaryDe } from './de.ts';
import { glossaryPtBr } from './pt-BR.ts';
import { glossaryZhHk } from './zh-HK.ts';
import { glossaryRu } from './ru.ts';
import { glossaryZhTw } from './zh-TW.ts';
import type { Glossary, Term } from './types.ts';
import { rowOfKey, type LangKey } from '#lib/locale/registry.ts';

/** Every served locale's glossary (a missing one is a type error). */
export const GLOSSARIES: Record<LangKey, Glossary> = {
	en: glossaryEn,
	zh: glossaryZh,
	id: glossaryId,
	vi: glossaryVi,
	ko: glossaryKo,
	ja: glossaryJa,
	it: glossaryIt,
	tr: glossaryTr,
	'es-MX': glossaryEsMx,
	fr: glossaryFr,
	de: glossaryDe,
	'pt-BR': glossaryPtBr,
	'zh-HK': glossaryZhHk,
	ru: glossaryRu,
	'zh-TW': glossaryZhTw
};

export type Segment = { text: string; term?: string };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache: Record<string, RegExp> = {};

function patternOf(code: LangKey): { re: RegExp; byForm: Record<string, string> } {
	const g = GLOSSARIES[code];
	// The locale's own casing: Turkish "imza" starts a sentence as "İmza", never "Imza".
	const intl = rowOfKey(code).intl;
	const byForm: Record<string, string> = {};
	const forms: string[] = [];
	for (const [key, term] of Object.entries(g)) {
		for (const f of term.forms) {
			// A lowercase form also matches at the start of a sentence; a name (Safe, Permit2) only as written.
			const variants =
				f === f.toLocaleLowerCase(intl)
					? [f, f.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase(intl))]
					: [f];
			for (const v of variants) {
				byForm[v] = key;
				forms.push(v);
			}
		}
	}
	forms.sort((a, b) => b.length - a.length);
	const body = forms.map(escape).join('|');
	// A term is a whole word where the locale delimits words (the registry's `wordBoundaries`).
	const edge = rowOfKey(code).wordBoundaries;
	const start = edge === 'none' ? '' : '(?<![\\p{L}\\p{N}_])';
	const end = edge === 'both' ? '(?![\\p{L}\\p{N}_])' : '';
	cache[code] ??= new RegExp(`${start}(${body})${end}`, 'gu');
	return { re: cache[code], byForm };
}

/**
 * The terms marked on the card and in the steps' term line (u23 D7): the jargon a reader meets
 * there, never the everyday words (allowance, signature, contract…), so the card is not cluttered.
 */
export const JARGON: ReadonlySet<string> = new Set([
	'permit2',
	'universalRouter',
	'implementation',
	'delegatecall',
	'delegate',
	'eip7702',
	'proxy',
	'nonce',
	'selector',
	'sourcify',
	'abi',
	'attested',
	'descriptor',
	'reactor',
	'settlement',
	'hook',
	'entryPoint',
	'smartAccount'
]);

/** Words too basic to underline in a headline: a reader knows them there from the context. */
export const PLAIN_IN_HEADLINE = new Set(['signature', 'simulation', 'nonce']);

/**
 * The text's segments, each glossary term marked (each term once, at most `limit`).
 * `keep(key)`: whether this term may be marked here (once per screen, never in a headline's basics).
 */
export function glossed(
	text: string,
	code: LangKey,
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

export const termOf = (key: string, code: LangKey): Term | undefined => GLOSSARIES[code][key];
