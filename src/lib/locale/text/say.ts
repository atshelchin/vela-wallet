/**
 * The shell's own sentences (the brief, the card, the interface) in the same template language as
 * the core's messages (`template.ts`): a template from the locale's table, its slots given here
 * as typed arguments, through the locale's typography pass. Code chooses the meaning (which
 * template, which arguments); the locale's template chooses the words.
 *
 * An argument is:
 * - a string: a cited value (an address, a symbol, a name, an amount as shown), inserted as it is;
 * - a number or a bigint: a count (grouped the locale's way; a selector reads its plural category);
 * - a boolean: a flag a selector reads as `true` / `false` (it shows nothing itself);
 * - `own(text)`: the locale's own words (a phrase from its table: `{x^}` may capitalise it);
 * - `pick(key)`: a value a selector reads by name (`{who|signer:…|observer:…}`);
 * - `word(entry)`: one of the locale's words, with its forms and gender;
 * - `list(items)`: nouns joined by `Intl.ListFormat` ("A, B, and C", "A、B和C").
 */
import {
	fill,
	listParts,
	parse,
	baseOf,
	type Filled,
	type Node,
	type WordEntry
} from './template.ts';
import { typeset, quotedIn } from './typeset.ts';
import type { Part } from './part.ts';
import { groupInteger } from '#lib/format/amount.ts';
import {
	REGISTRY,
	localeOfKey,
	DEFAULT_LOCALE,
	type LangKey,
	type LocaleCode
} from '../registry.ts';

export type Arg = string | number | bigint | boolean | Filled;

export const own = (text: string): Filled => ({ parts: [{ kind: 'text', text }] });
export const cite = (text: string): Filled => ({ parts: [{ kind: 'name', text }] });
export const pick = (key: string): Filled => ({ parts: [], key });
export const word = (w: WordEntry): Filled => ({
	parts: [{ kind: 'text', text: baseOf(w) }],
	word: w
});

const PARSED = new Map<string, Node[]>();
const parsed = (t: string) => {
	let n = PARSED.get(t);
	if (!n) PARSED.set(t, (n = parse(t)));
	return n;
};

function argOf(a: Arg | undefined, intl: string): Filled | undefined {
	if (a == null) return undefined;
	if (typeof a === 'string') return cite(a);
	if (typeof a === 'boolean') return { parts: [], key: String(a) };
	if (typeof a === 'number' || typeof a === 'bigint')
		return {
			parts: [{ kind: 'text', text: groupInteger(a, intl) }],
			count: Number(a)
		};
	return a;
}

/** Items joined as a list of nouns, the locale's way (`Intl.ListFormat`). */
export const list = (items: readonly (string | Filled)[], intl: string): Filled => ({
	parts: listParts(
		items.map((x) => (typeof x === 'string' ? cite(x).parts : x.parts)),
		intl
	)
});

/** A template's parts in a registry locale (any status: the tests' fixtures use planned ones). */
export function sayPartsIn(
	code: LocaleCode,
	template: string,
	args: Readonly<Record<string, Arg | undefined>> = {}
): Part[] {
	const row = REGISTRY[code];
	return typeset(
		fill(parsed(template), (slot) => argOf(args[slot.replace(/^@/, '')], row.intl), row.intl),
		row
	);
}

/** A template's text in a registry locale (a third party's words in its quotation marks). */
export const sayIn = (
	code: LocaleCode,
	template: string,
	args: Readonly<Record<string, Arg | undefined>> = {}
): string =>
	sayPartsIn(code, template, args)
		.map((p) => (p.kind === 'quote' && !p.marked ? quotedIn(REGISTRY[code], p.text) : p.text))
		.join('');

/** A template's text in a served locale, by its strings' key. */
export const say = (
	key: LangKey,
	template: string,
	args: Readonly<Record<string, Arg | undefined>> = {}
): string => sayIn(localeOfKey(key) ?? DEFAULT_LOCALE, template, args);

/** A template's parts in a served locale, by its strings' key. */
export const sayParts = (
	key: LangKey,
	template: string,
	args: Readonly<Record<string, Arg | undefined>> = {}
): Part[] => sayPartsIn(localeOfKey(key) ?? DEFAULT_LOCALE, template, args);
