/**
 * The words of the core's closed sets (`MsgWord`), who wrote a quote (`QuoteBy`), how a list
 * that is not a list of nouns is joined (`MsgSep`) and how a position is said (`Ordinal`), per
 * locale: each locale's own file (`words.<key>.ts`), gathered here. A word the core adds and a
 * locale lacks fails the type-check; a form a template asks for and a word lacks fails the gate
 * (`locale.spec.ts`).
 */
import type { QuoteByKey, SepKey, WordKey } from './types.ts';
import { baseOf, type WordEntry } from '#lib/locale/text/template.ts';
import { useCoreWords } from '#lib/brief/titles/index.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { WORDS_EN } from './words.en.ts';
import { WORDS_ZH } from './words.zh.ts';
import { WORDS_ID } from './words.id.ts';
import { WORDS_VI } from './words.vi.ts';
import { WORDS_KO } from './words.ko.ts';
import { WORDS_JA } from './words.ja.ts';
import { WORDS_IT } from './words.it.ts';
import { WORDS_TR } from './words.tr.ts';
import { WORDS_ES_MX } from './words.es-MX.ts';
import { WORDS_FR } from './words.fr.ts';
import { WORDS_DE } from './words.de.ts';
import { WORDS_PT_BR } from './words.pt-BR.ts';
import { WORDS_ZH_HK } from './words.zh-HK.ts';
import { WORDS_RU } from './words.ru.ts';
import { WORDS_ZH_TW } from './words.zh-TW.ts';

export interface LocaleWords {
	/**
	 * Each word: its base form, or (for a language whose templates ask for them) its forms by
	 * name and its gender (`template.ts` `WordEntry`).
	 */
	words: Record<WordKey, WordEntry>;
	quoteBy: Record<QuoteByKey, string>;
	/** Every separator but `AndBare`, which `Intl.ListFormat` joins (a list of nouns). */
	seps: Record<Exclude<SepKey, 'AndBare'>, string>;
	/** A position in an order ("168th"; Chinese: the number alone, the template says "第 {n}"). */
	ordinal: (n: number, intl: string) => string;
}

export const LOCALE_WORDS = {
	en: WORDS_EN,
	zh: WORDS_ZH,
	id: WORDS_ID,
	vi: WORDS_VI,
	ko: WORDS_KO,
	ja: WORDS_JA,
	it: WORDS_IT,
	tr: WORDS_TR,
	'es-MX': WORDS_ES_MX,
	fr: WORDS_FR,
	de: WORDS_DE,
	'pt-BR': WORDS_PT_BR,
	'zh-HK': WORDS_ZH_HK,
	ru: WORDS_RU,
	'zh-TW': WORDS_ZH_TW
} satisfies Record<LangKey, LocaleWords>;

// The titles' fallback (a recording without its message) says a core word in the locale's words.
useCoreWords((code, id) => {
	const w = (LOCALE_WORDS as Record<string, LocaleWords>)[code]?.words[id as WordKey];
	return w === undefined ? undefined : baseOf(w);
});

const each = <T>(f: (w: LocaleWords) => T) =>
	Object.fromEntries(Object.entries(LOCALE_WORDS).map(([k, w]) => [k, f(w)])) as Record<LangKey, T>;

/** Each served locale's words of the core's closed sets. */
export const WORDS: Record<LangKey, Record<WordKey, WordEntry>> = each((w) => w.words);

/** Each served locale's quote attributions. */
export const QUOTE_BY: Record<LangKey, Record<QuoteByKey, string>> = each((w) => w.quoteBy);
