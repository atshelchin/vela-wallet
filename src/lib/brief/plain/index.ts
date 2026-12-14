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
import { plainId } from './id.ts';
import { plainVi } from './vi.ts';
import { plainKo } from './ko.ts';
import { plainJa } from './ja.ts';
import { plainIt } from './it.ts';
import { plainTr } from './tr.ts';
import { plainEsMx } from './es-MX.ts';
import { plainFr } from './fr.ts';
import { plainDe } from './de.ts';
import { plainPtBr } from './pt-BR.ts';
import { plainZhHk } from './zh-HK.ts';
import { plainRu } from './ru.ts';
import { plainZhTw } from './zh-TW.ts';
import type { Catalogue, PlainText, PlainValues } from './types.ts';
import type { LangKey } from '#lib/locale/registry.ts';

const BY_LOCALE = {
	en: plainEn,
	zh: plainZh,
	id: plainId,
	vi: plainVi,
	ko: plainKo,
	ja: plainJa,
	it: plainIt,
	tr: plainTr,
	'es-MX': plainEsMx,
	fr: plainFr,
	de: plainDe,
	'pt-BR': plainPtBr,
	'zh-HK': plainZhHk,
	ru: plainRu,
	'zh-TW': plainZhTw
} satisfies Record<LangKey, Catalogue>;
export const CATALOGUES: Readonly<Record<string, Catalogue>> = BY_LOCALE;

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

/**
 * Patterns whose value is one of the core's own titles or names ("Implementation: Partial match",
 * "DELEGATECALL to Safe's MultiSendCallOnly 1.4.1"). A catalogue keys its sentences by the
 * English value (IMPL); where its sentence instead cites the value, the value is said through
 * the titles table, so no English phrase is left inside a translated sentence.
 */
const TITLE_ARGS = new Set(['Implementation: {}', 'DELEGATECALL to {}']);

/** The gloss filled; a value it cites is said in the page's language where the table has it. */
function fillSaid(text: PlainText, v: PlainValues, key: string, code: string, intl: string) {
	const said = fill(text, v);
	if (!TITLE_ARGS.has(key) || typeof text === 'string' || code === 'en') return said;
	const args = v.args.map((a) => {
		const t = coreTitle(a, code, intl);
		return t.original ? a : t.text;
	});
	// Only where the English value itself is in the sentence (a keyed sentence names none).
	const cites = v.args.some((a, i) => a && args[i] !== a && said.includes(a));
	return cites ? fill(text, { ...v, args }) : said;
}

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
	values: Omit<PlainValues, 'args'> = {},
	perspective: 'signer' | 'observer' = 'signer'
): Plain {
	const hit = glossKey(title, code);
	if (hit) {
		const gloss = CATALOGUES[code][hit.key];
		const v = { ...values, args: hit.args };
		const say = perspective === 'observer' ? (gloss.observer ?? gloss.say) : gloss.say;
		const means = perspective === 'observer' ? (gloss.observerMeans ?? gloss.means) : gloss.means;
		return {
			say: fillSaid(say, v, hit.key, code, intl),
			means: fillSaid(means, v, hit.key, code, intl),
			glossed: true,
			lang: intl
		};
	}
	const t = coreTitle(title, code, intl);
	return { say: t.text, means: null, glossed: false, lang: t.lang };
}
