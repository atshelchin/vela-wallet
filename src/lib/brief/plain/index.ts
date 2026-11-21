/**
 * A core finding title in plain words, for Simple mode: the catalogue's
 * sentence and its "what this means", with the values filled in. A static
 * title is looked up as is; a dynamic one is matched against its pattern
 * (`{}` stands for a value, possibly empty). A title with no gloss falls
 * back to the localised title (and no "means").
 */
import { coreTitle } from '../titles/index.ts';
import { plainEn } from './en.ts';
import { plainZh } from './zh.ts';
import type { Catalogue, PlainText, PlainValues } from './types.ts';

export const CATALOGUES: Record<string, Catalogue> = { en: plainEn, zh: plainZh };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled: Record<string, { re: RegExp; key: string }[]> = {};
function patterns(code: string) {
	compiled[code] ??= Object.keys(CATALOGUES[code] ?? {})
		.filter((k) => k.includes('{}'))
		.map((key) => ({ re: new RegExp(`^${key.split('{}').map(escape).join('(.*?)')}$`), key }));
	return compiled[code];
}

/** The catalogue key a title falls under, and the pattern's values. */
export function glossKey(title: string, code: string): { key: string; args: string[] } | null {
	const table = CATALOGUES[code];
	if (!table) return null;
	if (table[title]) return { key: title, args: [] };
	for (const { re, key } of patterns(code)) {
		const m = re.exec(title);
		if (m) return { key, args: m.slice(1) };
	}
	return null;
}

/** The catalogue's entry for a title (with the pattern's values), if it has one. */
export function glossOf(title: string, code: string) {
	const hit = glossKey(title, code);
	return hit ? { gloss: CATALOGUES[code][hit.key], args: hit.args } : null;
}

const fill = (text: PlainText, v: PlainValues) => (typeof text === 'string' ? text : text(v));

export interface Plain {
	say: string;
	means: string | null;
	/** True when the catalogue has it; false: the localised core title. */
	glossed: boolean;
	lang: string;
}

export function plainOf(
	title: string,
	code: string,
	intl: string,
	values: Omit<PlainValues, 'args'> = {}
): Plain {
	const hit = glossKey(title, code);
	if (hit) {
		const gloss = CATALOGUES[code][hit.key];
		const v = { ...values, args: hit.args };
		return { say: fill(gloss.say, v), means: fill(gloss.means, v), glossed: true, lang: intl };
	}
	const t = coreTitle(title, code, intl);
	return { say: t.text, means: null, glossed: false, lang: t.lang };
}
