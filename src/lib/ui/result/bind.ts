/**
 * The card's word tables, from their per-locale templates (`<area>.<key>.ts`, strings in the
 * template language of `#lib/locale/text/template.ts`) to the callable words the components use.
 *
 * A table's `Spec` is language-neutral code: for each entry that takes values, how its positional
 * arguments become the template's named slots (a count, a cited value, a flag). Each locale's file
 * holds only the template; `bind` makes `(…args) => string` from the two, so every locale's
 * sentence is chosen by the same code and worded by its own template. The reader's perspective is
 * a selector in the templates (`{@who|signer:…|observer:…}`), filled here once per table.
 */
import { pick, say, type Arg } from '#lib/locale/text/say.ts';
import type { Filled } from '#lib/locale/text/template.ts';
import { rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import { punctuated } from '#lib/locale/text/typeset.ts';
import type { Perspective } from './perspective.ts';

type Args = Readonly<Record<string, Arg | undefined>>;
type Fn = (...a: never[]) => Args;
export interface Spec {
	readonly [k: string]: Fn | Spec;
}

/**
 * A table's per-locale shape: every entry the spec names is a template string, the rest as the
 * words' own type (fixed strings, nested records).
 */
export type Raw<W, S> = {
	[K in keyof W]: K extends keyof S
		? S[K] extends Fn
			? string
			: S[K] extends Spec
				? Raw<W[K], S[K]>
				: W[K]
		: W[K];
};

/**
 * A number as the template's count: shown as given (no regrouping), selectable by plural category.
 * A plain number in a spec's arguments is grouped the locale's way instead (`say`).
 */
export const num = (n: number | string | bigint): Filled => ({
	parts: [{ kind: 'text', text: String(n) }],
	count: Number(n)
});

const isObject = (x: unknown): x is Record<string, unknown> =>
	!!x && typeof x === 'object' && !Array.isArray(x);

/**
 * A fixed string of a template table (no slot), as the page shows it: the locale's space before
 * `: ; ! ?` (French), which the typography pass gives every template but a string used as it is
 * would otherwise miss ("GoPlus signale : "). Other locales: unchanged. A string with a brace is
 * a template, typeset where it is filled.
 */
export function fixedIn(key: LangKey, text: string): string {
	if (text.includes('{')) return text;
	const before = rowOfKey(key).spaceBefore;
	return Object.keys(before).length ? punctuated(text, before) : text;
}

/** Every fixed string of a locale's table through `fixedIn` (functions and patterns as they are). */
export function typesetFixed<T>(key: LangKey, table: T): T {
	if (!Object.keys(rowOfKey(key).spaceBefore).length) return table;
	const walk = (v: unknown): unknown =>
		typeof v === 'string'
			? fixedIn(key, v)
			: Array.isArray(v)
				? v.map(walk)
				: isObject(v) && !(v instanceof RegExp)
					? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]))
					: v;
	return walk(table) as T;
}

/** Each locale's table of a record through `typesetFixed`. */
export const typesetEach = <R extends Partial<Record<LangKey, unknown>>>(tables: R): R =>
	Object.fromEntries(
		Object.entries(tables).map(([k, v]) => [k, typesetFixed(k as LangKey, v)])
	) as R;

/** The table's callable words in `key`, for `perspective`. */
export function bind<W>(
	key: LangKey,
	raw: object,
	spec: Spec,
	perspective: Perspective = 'signer'
): W {
	const who = pick(perspective);
	const walk = (t: Record<string, unknown>, s: Spec | undefined): Record<string, unknown> => {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(t)) {
			const f = s?.[k];
			if (typeof f === 'function' && typeof v === 'string')
				out[k] = (...a: never[]) => say(key, v, { who, ...f(...a) });
			else if (typeof v === 'string' && v.includes('{@who')) out[k] = say(key, v, { who });
			else if (typeof v === 'string') out[k] = fixedIn(key, v);
			else if (Array.isArray(v))
				out[k] = v.map((x) =>
					typeof x === 'string' ? (x.includes('{@who') ? say(key, x, { who }) : fixedIn(key, x)) : x
				);
			else if (isObject(v)) out[k] = walk(v, isObject(f) ? (f as Spec) : undefined);
			else out[k] = v;
		}
		return out;
	};
	return walk(raw as Record<string, unknown>, spec) as W;
}

/** Bound once per locale and perspective (the tables are fixed). */
export function boundTables<W>(
	raws: Record<LangKey, object>,
	spec: Spec
): (key: LangKey, perspective?: Perspective) => W {
	const cache = new Map<string, W>();
	return (key, perspective = 'signer') => {
		const id = `${key}\u0000${perspective}`;
		let w = cache.get(id);
		if (!w) cache.set(id, (w = bind<W>(key, raws[key], spec, perspective)));
		return w;
	};
}
