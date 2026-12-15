/**
 * The template language of every string table: the core's messages (`cat/*.<key>.ts`), the
 * brief's sentences and the card's words. One syntax, one parser, one renderer, one typography
 * pass per locale (docs/locales.md is the writer's guide).
 *
 * - `{x}`        the slot `x`, inserted as it is (a cited value: never inflected, never
 *                re-capitalised, never followed by a suffix: the lint holds every template to it);
 * - `{x^}`       the slot's first letter capitalised the locale's way, where a sentence starts with
 *                it (only the locale's own words change: a nested sentence, a word; a cited value
 *                is left as it is);
 * - `{x:gen}`    the word in slot `x` in a grammatical form of the locale's word table (`gen`,
 *                `dat`, `acc.def`…); a word the table lacks the form for fails the gate;
 * - `{x|one:…|few:…|other:…}` a selector: on a number, its CLDR plural category in the locale
 *                (`zero one two few many other`), an exact value (`=0`, `=1`) before the
 *                categories; on a value (`{who|signer:…|observer:…}`, a flag `{f|true:…|false:…}`)
 *                its name; on a word its gender (`{x|m:…|f:…|n:…}`). `other` is the fallback.
 *                Each case is a template itself (slots and selectors inside, no brace escapes);
 * - `{@x|…}`     a selector on a context value the renderer is given (not one of the message's
 *                slots: `@who`, the reader's perspective);
 * - `{{`, `}}`   literal braces (outside a selector).
 *
 * `{n|call|calls}` (two unnamed forms: one, other) is still read, as the core's English
 * templates write it; a locale's own templates name their categories.
 */
import type { Part } from './part.ts';

export type Node =
	| { text: string }
	| { slot: string; capital?: boolean; form?: string }
	| { slot: string; capital?: boolean; cases: Case[] };

export interface Case {
	key: string;
	body: Node[];
}

const KEY = /^(=-?\d+(?:\.\d+)?|[A-Za-z][\w.-]*):/;
const HEAD = /^(@?[A-Za-z_][\w]*)(\^)?(?::([a-z][a-z0-9.]*))?$/;

/** A template read into its nodes (a malformed placeholder is kept as text). */
export function parse(template: string): Node[] {
	return seq(template, 0, 0)[0];
}

function seq(s: string, start: number, depth: number): [Node[], number] {
	const out: Node[] = [];
	let text = '';
	let i = start;
	const flush = () => {
		if (text) out.push({ text });
		text = '';
	};
	while (i < s.length) {
		const c = s[i];
		if (depth === 0 && (c === '{' || c === '}') && s[i + 1] === c) {
			text += c;
			i += 2;
			continue;
		}
		if (depth > 0 && (c === '|' || c === '}')) break;
		if (c === '{') {
			flush();
			const [node, next] = placeholder(s, i + 1);
			out.push(node);
			i = next;
			continue;
		}
		text += c;
		i++;
	}
	flush();
	return [out, i];
}

function placeholder(s: string, start: number): [Node, number] {
	let j = start;
	while (j < s.length && s[j] !== '|' && s[j] !== '}') j++;
	const head = HEAD.exec(s.slice(start, j).trim());
	const name = head?.[1] ?? s.slice(start, j).trim();
	const capital = head?.[2] ? { capital: true } : {};
	if (s[j] !== '|') {
		const form = head?.[3] ? { form: head[3] } : {};
		return [{ slot: name, ...capital, ...form }, j < s.length ? j + 1 : j];
	}
	const raw: { key: string | null; body: Node[] }[] = [];
	while (s[j] === '|') {
		j++;
		const k = KEY.exec(s.slice(j));
		if (k) j += k[0].length;
		const [body, next] = seq(s, j, 1);
		raw.push({ key: k ? k[1] : null, body });
		j = next;
	}
	// Unnamed forms (the core's English, "{n|call|calls}"): the first for one, the last for the rest.
	const named = raw.every((c) => c.key !== null);
	const cases: Case[] = raw.map((c, i) => ({
		key: named
			? c.key!
			: i === 0 && raw.length > 1
				? 'one'
				: i === raw.length - 1
					? 'other'
					: `#${i}`,
		body: named ? c.body : c.key === null ? c.body : [{ text: `${c.key}:` }, ...c.body]
	}));
	return [{ slot: name, ...capital, cases }, j < s.length ? j + 1 : j];
}

/** Every placeholder of a template, nested ones too, with the text that follows it. */
export function placeholders(nodes: Node[]): {
	node: Exclude<Node, { text: string }>;
	after: string;
}[] {
	const out: { node: Exclude<Node, { text: string }>; after: string }[] = [];
	nodes.forEach((n, i) => {
		if ('text' in n) return;
		const next = nodes[i + 1];
		out.push({ node: n, after: next && 'text' in next ? next.text : '' });
		if ('cases' in n) for (const c of n.cases) out.push(...placeholders(c.body));
	});
	return out;
}

/** The slot names a template uses, each once, in order (context values `@x` are not slots). */
export const slotNames = (template: string): string[] => [
	...new Set(
		placeholders(parse(template))
			.map((p) => p.node.slot)
			.filter((s) => !s.startsWith('@'))
	)
];

/**
 * A word of a locale's word table: its base form, or its forms by name (`gen`, `dat`…) and its
 * gender (`m`, `f`, `n`, or whatever tags the locale's templates select on). `indeclinable`
 * says every form is the base form, on purpose (an acronym, a name).
 */
export type WordEntry =
	| string
	| { base: string; gender?: string; forms?: Record<string, string>; indeclinable?: boolean };

export const baseOf = (w: WordEntry): string => (typeof w === 'string' ? w : w.base);

/** The word's form `form`, or null where the locale's table lacks it. */
export function formOf(w: WordEntry, form: string): string | null {
	if (typeof w === 'string') return null;
	if (w.indeclinable) return w.base;
	return w.forms?.[form] ?? null;
}

export const genderOf = (w: WordEntry): string | undefined =>
	typeof w === 'string' ? undefined : w.gender;

/** A slot, filled: how it shows, and what a selector on it reads. */
export interface Filled {
	parts: Part[];
	/** A number: a selector reads its exact value, then its plural category. */
	count?: number;
	/** A value a selector reads by name (a perspective, a flag, a kind, a word's name). */
	key?: string;
	/** One of the locale's words: a form request reads its forms, a selector its gender. */
	word?: WordEntry;
}

/** The case a selector takes for a filled slot (null: none fits, the gate's business). */
export function choose(cases: Case[], f: Filled | undefined, intl: string): Case | null {
	const by = (k: string | undefined) => (k == null ? undefined : cases.find((c) => c.key === k));
	let hit: Case | undefined;
	if (f?.count != null && !Number.isNaN(f.count))
		hit = by(`=${f.count}`) ?? by(new Intl.PluralRules(intl).select(f.count));
	else if (f?.key != null) hit = by(f.key) ?? (f.word ? by(genderOf(f.word)) : undefined);
	else if (f?.word) hit = by(genderOf(f.word));
	else if (f?.count != null) hit = by(new Intl.PluralRules(intl).select(f.count));
	return hit ?? by('other') ?? null;
}

/** What a form request does when the locale's table lacks the form (tests make it throw). */
export const MISSING_FORM = { strict: false };

/**
 * A template's nodes, filled: each slot by `get` (a slot `get` lacks is left out), each selector's
 * case chosen, each form request answered from the word's forms.
 */
export function fill(
	nodes: Node[],
	get: (slot: string) => Filled | undefined,
	intl: string
): Part[] {
	const out: Part[] = [];
	for (const n of nodes) {
		if ('text' in n) {
			out.push({ kind: 'text', text: n.text });
			continue;
		}
		const f = get(n.slot);
		let parts: Part[];
		if ('cases' in n) {
			const c = choose(n.cases, f, intl);
			parts = c ? fill(c.body, get, intl) : [];
		} else if (!f) continue;
		else if (n.form) {
			const form = f.word ? formOf(f.word, n.form) : null;
			if (form == null && MISSING_FORM.strict)
				throw new Error(`no form "${n.form}" for slot "${n.slot}"`);
			parts = form == null ? f.parts : [{ kind: 'text', text: form }];
		} else parts = f.parts;
		if (n.capital) parts = capitalised(parts, intl);
		out.push(...parts);
	}
	return out;
}

/** The first letter capitalised (the locale's case mapping), only where it is the locale's own words. */
function capitalised(parts: Part[], intl: string): Part[] {
	const [first, ...rest] = parts;
	if (first?.kind !== 'text') return parts;
	return [
		{
			...first,
			text: first.text.replace(/^\s*\p{Ll}/u, (c) => c.toLocaleUpperCase(intl))
		},
		...rest
	];
}

/**
 * Items as a list of nouns, joined by `Intl.ListFormat` ("A, B, and C", "A、B和C"): each item's
 * parts kept (an address stays a chip).
 */
export function listParts(items: Part[][], intl: string): Part[] {
	if (items.length < 2) return items[0] ?? [];
	// The items' own text goes to ListFormat (Spanish "y" becomes "e" before an i- sound), and
	// each element comes back, in order, as the item's parts.
	let k = 0;
	return new Intl.ListFormat(intl, { type: 'conjunction', style: 'long' })
		.formatToParts(items.map((x) => x.map((p) => p.text).join('')))
		.flatMap((p): Part[] =>
			p.type === 'element' ? items[k++] : p.value ? [{ kind: 'text', text: p.value }] : []
		);
}

/** Nodes written back as a template (`parse(print(nodes))` is `nodes`). */
export function print(nodes: Node[], depth = 0): string {
	return nodes
		.map((n) => {
			if ('text' in n) return depth ? n.text : n.text.replace(/[{}]/g, (c) => c + c);
			const head = `${n.slot}${n.capital ? '^' : ''}`;
			if (!('cases' in n)) return `{${head}${n.form ? `:${n.form}` : ''}}`;
			return `{${head}${n.cases.map((c) => `|${c.key}:${print(c.body, depth + 1)}`).join('')}}`;
		})
		.join('');
}
