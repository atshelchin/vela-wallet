/**
 * The core's titles (finding titles, gap titles, section headings) in the
 * interface's language, for headings and lists. Only the title: the
 * statement itself (its detail) stays the core's English, marked as such.
 *
 * A static title is looked up as is. A dynamic one (`format!` in the core,
 * `{}` in CORE_TITLES) is matched against its pattern; the translation
 * places the core's values with `{0}`, `{1}`…, untouched. A title with no
 * entry shows as the core wrote it, marked "original".
 */
import { en } from './en.ts';
import { zh } from './zh.ts';
import { id } from './id.ts';
import { vi } from './vi.ts';
import { ko } from './ko.ts';
import { ja } from './ja.ts';
import { IT } from './it.ts';
import { tr } from './tr.ts';
import { esMx } from './es-MX.ts';
import { fr } from './fr.ts';
import { de } from './de.ts';
import { ptBr } from './pt-BR.ts';
import { zhHk } from './zh-HK.ts';
import { ru } from './ru.ts';
import { zhTw } from './zh-TW.ts';
import { OBSERVER_EN } from './observer.en.ts';
import { OBSERVER_ZH } from './observer.zh.ts';
import { OBSERVER_ID } from './observer.id.ts';
import { OBSERVER_VI } from './observer.vi.ts';
import { OBSERVER_KO } from './observer.ko.ts';
import { OBSERVER_JA } from './observer.ja.ts';
import { OBSERVER_IT } from './observer.it.ts';
import { OBSERVER_TR } from './observer.tr.ts';
import { OBSERVER_ES_MX } from './observer.es-MX.ts';
import { OBSERVER_FR } from './observer.fr.ts';
import { OBSERVER_DE } from './observer.de.ts';
import { OBSERVER_PT_BR } from './observer.pt-BR.ts';
import { OBSERVER_ZH_HK } from './observer.zh-HK.ts';
import { OBSERVER_RU } from './observer.ru.ts';
import { OBSERVER_ZH_TW } from './observer.zh-TW.ts';
import { CORE_LANGUAGE, localeOfKey, REGISTRY, type LangKey } from '#lib/locale/registry.ts';
import { spaced } from '#lib/locale/text/typeset.ts';
import type { Part } from '#lib/locale/text/part.ts';
import { MSG_WORDS, MSG_WORD_FAMILY } from '#lib/core/generated/titles/msg-table.ts';

/** Whether the locale spaces Han and Latin (its registry row). */
const TABLE_SPACING = (code: string) => {
	const c = localeOfKey(code);
	return c ? REGISTRY[c].cjkSpacing : false;
};

const TABLES = {
	en,
	zh,
	'zh-TW': zhTw,
	ru: ru,
	'zh-HK': zhHk,
	'pt-BR': ptBr,
	ja: ja,
	it: IT,
	tr: tr,
	'es-MX': esMx,
	fr: fr,
	de: de,
	ko: ko,
	vi: vi,
	id: id
} satisfies Record<LangKey, Record<string, string>>;
/** Titles said of a transaction already sent, where they address the one about to sign. */
const OBSERVER = {
	en: OBSERVER_EN,
	zh: OBSERVER_ZH,
	id: OBSERVER_ID,
	vi: OBSERVER_VI,
	ko: OBSERVER_KO,
	ja: OBSERVER_JA,
	it: OBSERVER_IT,
	tr: OBSERVER_TR,
	'es-MX': OBSERVER_ES_MX,
	fr: OBSERVER_FR,
	de: OBSERVER_DE,
	'pt-BR': OBSERVER_PT_BR,
	'zh-HK': OBSERVER_ZH_HK,
	ru: OBSERVER_RU,
	'zh-TW': OBSERVER_ZH_TW
} satisfies Record<LangKey, Record<string, string>>;
/** The language the core writes its titles in: its own titles are that table's, as they are. */
export const SOURCE_LANG = CORE_LANGUAGE;

export interface Title {
	text: string;
	/** The core's English, shown as is in another language. */
	original: boolean;
	lang: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Patterns that match nearly any title ("Called contract: 0x… on chain 1"): used only when
 * their heading ({0}) is a title of its own in the table, said in its translation; else the
 * title stays the core's.
 */
const CATCH_ALL = new Set(['{}: {}', '{}: {} on chain {}']);
/** Patterns whose value is itself a title ("Implementation · Sources"): said in its translation when it is one. */
/**
 * Patterns whose value at an index is itself one of the core's titles or role phrases (a nested
 * heading, the role a verifying contract plays): said through the same table, so no English
 * phrase is left inside a translated sentence.
 */
const NESTED: Record<string, readonly number[]> = {
	'Implementation · {}': [0],
	'Implementation: {}': [0],
	'The domain names no verifying contract, so the signature is not bound to {}.': [0],
	'The domain names {}, but its type does not include verifyingContract: the signature is not bound to {}.':
		[1],
	"the domain's verifying contract, signed: {}": [0],
	// A call's parent: one of the core's titles itself ("Permit2 allowance now (USDC) › call 2").
	'{} › call {}': [0],
	// The spender, said as the core titles it ("The verifying contract allowance now (USDC)").
	'{} allowance now ({})': [0],
	'Current allowance to {}': [0],
	'{} nonce': [0],
	'{}, by its code': [0],
	"{} ({} hook to {}), in the token's units": [0],
	// A row's own title with its unit said ("Gives at most, in the token's units").
	"{}, in the token's units": [0]
};

/**
 * Patterns whose value at an index is one of the core's closed words (its message's word slot,
 * msg-table `words`): said as the locale's word ("Sign-in nonce", "the pre hook"), never the
 * English word inside a translated title. By index, the word family.
 */
const NESTED_WORDS: Record<string, Readonly<Record<number, string>>> = {
	'Current allowance to {}': { 0: 'Spender' },
	'{} nonce': { 0: 'Subject' },
	'Sign-in {}': { 0: 'SignInField' },
	"{} ({} hook to {}), in the token's units": { 1: 'HookPhase' }
};

/**
 * A locale's word by the core's word id (`ui/msg/words.ts` registers it: this module is shared
 * with the server and imports nothing of the interface). Unregistered: no word, the title stays
 * as the table says it.
 */
let wordOf: (code: string, id: string) => string | undefined = () => undefined;
export function useCoreWords(lookup: (code: string, id: string) => string | undefined) {
	wordOf = lookup;
}

/** The locale's word for a core word's English, within one family; undefined when none is. */
function closedWord(english: string, family: string, code: string): string | undefined {
	for (const [id, en] of Object.entries(MSG_WORDS as Record<string, string>))
		if (MSG_WORD_FAMILY[id] === family && en === english) return wordOf(code, id);
	return undefined;
}

/** The dynamic entries of a table, as patterns: the most specific (most literal text) first. */
const patterns = new Map<
	string,
	{
		re: RegExp;
		template: string;
		catchAll: boolean;
		nested: readonly number[];
		words: Readonly<Record<number, string>>;
		literal: number;
	}[]
>();
function patternsOf(code: string) {
	let list = patterns.get(code);
	if (!list) {
		list = Object.entries((TABLES as Record<string, Record<string, string>>)[code] ?? {})
			.filter(([key]) => key.includes('{}'))
			.map(([key, template]) => ({
				// A leading `{}` is a prefix the core may leave empty ("plain transfer, by shape").
				re: new RegExp(
					`^${key
						.split('{}')
						.map(escape)
						.map((part, i) =>
							i === 0 ? part : `${i === 1 && !key.split('{}')[0] ? '(.*?)' : '(.+?)'}${part}`
						)
						.join('')}$`
				),
				template,
				catchAll: CATCH_ALL.has(key),
				nested: NESTED[key] ?? [],
				words: NESTED_WORDS[key] ?? {},
				literal: key.replaceAll('{}', '').length
			}))
			.sort((a, b) => b.literal - a.literal);
		patterns.set(code, list);
	}
	return list;
}

export function coreTitle(
	title: string,
	code: string,
	intl: string,
	perspective: 'signer' | 'observer' = 'signer'
): Title {
	const source = code === SOURCE_LANG;
	const lang = source ? SOURCE_LANG : intl;
	const table = (TABLES as Record<string, Record<string, string>>)[code];
	const observed =
		perspective === 'observer'
			? (OBSERVER as Record<string, Record<string, string>>)[code]?.[title]
			: undefined;
	if (observed) return { text: observed, original: false, lang };
	const hit = table?.[title];
	if (hit) return { text: hit, original: false, lang };
	// In the core's own language, its own words are the page's.
	if (source) return { text: title, original: false, lang };
	// The most specific pattern first; but a match that leaves the core's English words in a value
	// ("Permit2 allowance {}" on "Permit2 allowance now (USDC)") gives way to one that does not.
	const matches = patternsOf(code)
		.map((p) => ({ p, m: p.re.exec(title) }))
		.filter((x): x is { p: (typeof x)['p']; m: RegExpExecArray } => x.m !== null);
	// (A nested value counts as said when it is itself a title the table has.)
	const wordy = (x: (typeof matches)[number]) =>
		x.m
			.slice(1)
			.some((v, i) =>
				x.p.words[i]
					? closedWord(v, x.p.words[i], code) === undefined
					: x.p.nested.includes(i)
						? coreTitle(v, code, intl, perspective).original
						: /\b[a-z]{3,}\b/.test(v)
			);
	const ordered = [...matches.filter((x) => !wordy(x)), ...matches.filter((x) => wordy(x))];
	for (const {
		p: { template, catchAll, nested, words },
		m
	} of ordered) {
		const values = m.slice(1);
		for (const [i, family] of Object.entries(words)) {
			const w = closedWord(values[Number(i)] ?? '', family, code);
			if (w !== undefined) values[Number(i)] = w;
		}
		for (const i of nested) {
			const inner = coreTitle(values[i] ?? '', code, intl, perspective);
			if (!inner.original) values[i] = inner.text;
		}
		if (catchAll) {
			const heading = table?.[values[0]];
			if (!heading) continue;
			values[0] = heading;
		}
		// The values as parts beside the template's words, through the locale's CJK–Latin spacing
		// (a value that is itself a translated title is no longer Latin: no space around it).
		const parts: Part[] = template
			.split(/(\{\d+\})/)
			.filter(Boolean)
			.map((x) => {
				const i = /^\{(\d+)\}$/.exec(x);
				return i
					? { kind: 'name' as const, text: values[Number(i[1])] ?? '' }
					: { kind: 'text' as const, text: x };
			});
		const spacedParts = TABLE_SPACING(code) ? spaced(parts) : parts;
		const text = spacedParts.map((x) => x.text).join('');
		return { text, original: false, lang: intl };
	}
	// A Safe deployment the core names by its publisher ("Safe's MultiSendCallOnly 1.4.1"): the
	// English possessive dropped, the product's own name kept, as every language writes it.
	const deployment = SAFE_DEPLOYMENT.exec(title);
	if (deployment) return { text: `Safe ${deployment[1]}`, original: false, lang: intl };
	return { text: title, original: true, lang: 'en' };
}

/** safe_deployments.rs `describe()`: "Safe's {name} {version}". */
const SAFE_DEPLOYMENT = /^Safe['’]s (\w+ \d+(?:\.\d+)*)$/;

export { en, zh, OBSERVER_EN, OBSERVER_ZH };

/** Every served locale's titles table (for the tests). */
export const TITLE_TABLES: Readonly<Record<LangKey, Record<string, string>>> = TABLES;
