/**
 * The locale gates, for every served locale (and every locale file on disk): what a writer of a
 * new locale runs (`npx vitest --run src/lib/locale`) and what lists every gap.
 *
 * 1. Layout: every table with an English file (`<key>.ts`, `<area>.<key>.ts`) has the same file
 *    for each served locale, and no locale file lacks its English one (docs/locales.md).
 * 2. Shape: each locale file exports what the English one does (names differing only by the
 *    locale token), with the same keys, the same kind of value at each, and each template naming
 *    the same slots as the English one (or, where code passes more than English uses, a subset
 *    of what it passes: `PASSED`).
 * 3. The core's messages: every served locale has every id, with exactly the core's slots, and
 *    every word.
 * 4. The lint (`text/lint.ts`) on every template of every locale: no suffix or particle on a
 *    cited slot, no elided article before one, every plural category of the locale, every case
 *    English selects on, every word form a template asks for, no hand-spaced punctuation.
 * 5. No verdict words (`rules/<code>.ts` `verdicts`) in any locale's own strings.
 */
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MSG_TABLE, MSG_WORDS, MSG_WORD_FAMILY } from '#lib/core/generated/titles/msg-table.ts';
import { TEMPLATES } from '#lib/ui/msg/render.ts';
import { LOCALE_WORDS } from '#lib/ui/msg/words.ts';
import { CORE_LANGUAGE, LANG_KEYS, REGISTRY, localeOfKey, type LangKey } from './registry.ts';
import { RULES } from './rules/index.ts';
import { lintTemplate } from './text/lint.ts';
import { slotNames, type WordEntry } from './text/template.ts';
import {
	bareName,
	ENGLISH_IS_THE_SOURCE,
	KEYED_BY_CORE_TEXT,
	localeFiles,
	PLAIN_TEXT,
	timeSlotsOf
} from './locale-files.ts';

/** Keys a locale may add or leave out (a form only some locales need). */
const OPTIONAL_KEYS = new Set(['observer', 'observerMeans']);

const FILES = localeFiles();
const TABLES = [...new Set(FILES.map((f) => f.table))].sort();
const fileOf = (table: string, key: string) =>
	FILES.find((f) => f.table === table && f.key === key)?.file;
const SERVED = LANG_KEYS;
/** The registry code whose strings are stored under `key`, whatever its status. */
const codeOfKey = (key: string) =>
	(Object.keys(REGISTRY) as (keyof typeof REGISTRY)[]).find((c) => REGISTRY[c].key === key)!;
/**
 * Every locale the gates hold: the served ones, and any other with files on disk (a locale being
 * written is checked as it is written; its files land as one complete set).
 */
const CHECKED = [...new Set<string>([...SERVED, ...FILES.map((f) => f.key)])];
const NOT_ENGLISH = CHECKED.filter((k) => k !== CORE_LANGUAGE);

/**
 * Leaves where code passes a locale more values than English uses (the brief's: each locale
 * picks among them, as its sentence needs), by table and path: the slots a locale may use.
 */
const PASSED: Record<string, readonly string[]> = {
	'brief/words.:BRIEF_.allow.unlimitedCapped': ['amount', 'asset', 'owned', 'owner', 'whom'],
	// An allowance's asset is also given as its symbol alone (`sym`) and whose it is (`whose`:
	// yours / owned by `owner` / none), for the words a locale puts between them ("tous vos USDT").
	'brief/words.:BRIEF_.allow.unlimitedAll': [
		'amount',
		'asset',
		'balance',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.allow.upToAll': [
		'amount',
		'asset',
		'balance',
		'hasAmount',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.allow.all': [
		'amount',
		'asset',
		'balance',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.allow.onceAny': [
		'amount',
		'asset',
		'balance',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.allow.once': [
		'amount',
		'asset',
		'balance',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.allow.revoke': [
		'amount',
		'asset',
		'balance',
		'owned',
		'owner',
		'sym',
		'unnamed',
		'whom',
		'whose'
	],
	'brief/words.:BRIEF_.run.grant': [
		'amount',
		'hasAmount',
		'hasSpender',
		'hasSymbol',
		'spender',
		'symbol',
		'unlimited',
		'unnamed'
	],
	'brief/words.:BRIEF_.line.RunCodeAsWithNote': ['give'],
	'brief/words.:BRIEF_.line.RunCodeAs': ['code', 'give', 'hasGive', 'hasWhose', 'whose'],
	'brief/words.:BRIEF_.controlWrite.of': ['account', 'slot', 'yours'],
	'brief/words.:BRIEF_.controlWrite.add': ['account', 'hasV', 'lead', 'of', 'slot', 'v'],
	'brief/words.:BRIEF_.controlWrite.remove': ['account', 'hasV', 'lead', 'of', 'slot', 'v'],
	'brief/words.:BRIEF_.declaration.listsBlocked': ['n', 'names'],
	'brief/words.:BRIEF_.declaration.listsOn': ['latinEnd', 'n', 'names'],
	'brief/words.:BRIEF_.overview.manyMore': ['first', 'more', 'total'],
	'brief/words.:BRIEF_.overview.manyOf': ['at', 'hasList', 'list', 'owned', 'owner'],
	'brief/words.:BRIEF_.overview.many': ['at', 'of', 'unlimited', 'whom'],
	'brief/words.:BRIEF_.overview.MaySpendAllUntilRevoked': [
		'at',
		'list',
		'owned',
		'owner',
		'sig',
		'spender'
	],
	// The steps' "not determined" line: the first one or two things and how many more; a locale
	// counts either the rest (`more`) or all of them (`total`: "A、B 等 5 项").
	'ui/result/headlines.:LAYER_.toReadWhat': ['first', 'hasSecond', 'more', 'second', 'total'],
	'brief/words.:BRIEF_.overview.MayControl': [
		'control',
		'controller',
		'handed',
		'hasControl',
		'hasOwner',
		'hasT',
		'owner',
		't',
		'target'
	]
};

/**
 * Leaves where code passes a value English does not use: a locale may use it on top of English's
 * slots (`named`: every list is one the locale names itself, so its name already says "list").
 */
const EXTRA: Record<string, readonly string[]> = {
	'brief/words.:BRIEF_.known.onList': ['named'],
	'brief/words.:BRIEF_.tagNote.OnList': ['named']
};

type Problem = string;

/** A word of a locale's word table given with its forms: `{ base, gender?, forms?, indeclinable? }`. */
const isWordEntry = (v: unknown): v is { base: string } =>
	!!v &&
	typeof v === 'object' &&
	typeof (v as { base?: unknown }).base === 'string' &&
	Object.keys(v).every((k) => ['base', 'gender', 'forms', 'indeclinable'].includes(k));

function compare(
	en: unknown,
	other: unknown,
	at: string,
	key: string,
	code: string,
	out: Problem[],
	strings: { path: string; en: string; other: string }[]
) {
	if (typeof en === 'string') {
		if (typeof other !== 'string') {
			// A word with its forms (docs/locales.md §4.3) where English has the bare word.
			if (isWordEntry(other)) return void strings.push({ path: at, en, other: other.base });
			if (typeof other !== 'function') out.push(`${at}: English is a string, ${key} is not`);
			return;
		}
		strings.push({ path: at, en, other });
		return;
	}
	if (typeof en === 'function') {
		if (typeof other !== 'function' && typeof other !== 'string')
			out.push(`${at}: English is a function, ${key} is ${typeof other}`);
		return;
	}
	if (Array.isArray(en) || en instanceof RegExp || en == null || typeof en !== 'object') return;
	if (other == null || typeof other !== 'object') {
		out.push(`${at}: missing in ${key}`);
		return;
	}
	const ek = Object.keys(en);
	// An empty English object is a locale's own data (its own chain names, its own lines).
	if (!ek.length) return;
	const ok = Object.keys(other);
	for (const k of ek)
		if (!(k in other)) {
			if (!OPTIONAL_KEYS.has(k)) out.push(`${at}.${k}: missing in ${key}`);
		} else
			compare(
				(en as Record<string, unknown>)[k],
				(other as Record<string, unknown>)[k],
				`${at}.${k}`,
				key,
				code,
				out,
				strings
			);
	for (const k of ok)
		if (!ek.includes(k) && !OPTIONAL_KEYS.has(k)) out.push(`${at}.${k}: in ${key}, not in English`);
}

const sorted = (xs: readonly string[]) => [...xs].sort();

describe('layout: one set of files per locale', () => {
	it('every table with an English file has one for each locale with files, and each served one', () => {
		const gaps: string[] = [];
		for (const t of TABLES) {
			if (!fileOf(t, CORE_LANGUAGE)) continue;
			for (const k of NOT_ENGLISH) if (!fileOf(t, k)) gaps.push(`${t}${k}.ts`);
		}
		expect(gaps).toEqual([]);
	});
	it('every locale file has its English one (or the English is the table’s source)', () => {
		const orphans = TABLES.filter(
			(t) => !fileOf(t, CORE_LANGUAGE) && !ENGLISH_IS_THE_SOURCE.some((s) => t.startsWith(s))
		);
		expect(orphans).toEqual([]);
	});
	it('a locale about to be served is told every file it needs (one per English table)', () => {
		// A registry locale with no file yet: every table is a gap for it.
		const fresh = [...new Set(Object.values(REGISTRY).map((r) => r.key))].find(
			(k) => !FILES.some((f) => f.key === k)
		);
		if (!fresh) return void expect(FILES.length).toBeGreaterThan(0);
		const needed = TABLES.filter((t) => fileOf(t, CORE_LANGUAGE)).map((t) => `${t}${fresh}.ts`);
		const missing = needed.filter((f) => !FILES.some((x) => `${x.table}${x.key}.ts` === f));
		expect(missing).toEqual(needed);
		expect(missing).toContain(`ui/msg/cat/basis.${fresh}.ts`);
		expect(missing).toContain(`ui/i18n/${fresh}.ts`);
	});
});

describe('shape and slots: each locale says what English says', () => {
	for (const table of TABLES) {
		const enFile = fileOf(table, CORE_LANGUAGE);
		if (!enFile || KEYED_BY_CORE_TEXT.some((s) => table.startsWith(s))) continue;
		for (const key of NOT_ENGLISH) {
			const file = fileOf(table, key);
			if (!file) continue;
			it(`${table}${key}.ts`, async () => {
				const en = (await import(/* @vite-ignore */ path.resolve(enFile))) as Record<
					string,
					unknown
				>;
				const other = (await import(/* @vite-ignore */ path.resolve(file))) as Record<
					string,
					unknown
				>;
				const byBare = (m: Record<string, unknown>, k: string) =>
					new Map(Object.entries(m).map(([n, v]) => [bareName(n, k), v]));
				const enX = byBare(en, CORE_LANGUAGE);
				const otherX = byBare(other, key);
				const problems: Problem[] = [];
				const strings: { path: string; en: string; other: string }[] = [];
				expect(sorted([...otherX.keys()]), 'exports').toEqual(sorted([...enX.keys()]));
				for (const [name, v] of enX)
					compare(v, otherX.get(name), name, key, key, problems, strings);
				const isMsg = table.startsWith('ui/msg/');
				const plain = PLAIN_TEXT.some((p) => table.startsWith(p));
				for (const s of strings) {
					// The core's slots are checked against MSG_TABLE below; plain text has none.
					if (isMsg || plain) continue;
					const theirs = sorted(slotNames(s.other));
					const ours = sorted(slotNames(s.en));
					const passed = PASSED[`${table}:${s.path}`];
					if (passed) {
						const extra = theirs.filter((x) => !passed.includes(x));
						if (extra.length) problems.push(`${s.path}: slots ${extra} are not passed`);
					} else if (
						theirs.filter((x) => !EXTRA[`${table}:${s.path}`]?.includes(x)).join() !== ours.join()
					)
						problems.push(`${s.path}: slots ${theirs.join(', ')} ≠ English ${ours.join(', ')}`);
				}
				expect(problems).toEqual([]);
			});
		}
	}
});

describe('the core’s messages, in every served locale', () => {
	for (const key of SERVED) {
		it(`${key}: every id, with exactly the core’s slots`, () => {
			const t = TEMPLATES[key] as Record<string, string>;
			expect(sorted(Object.keys(t))).toEqual(sorted(Object.keys(MSG_TABLE)));
			const wrong = Object.entries(MSG_TABLE)
				.filter(([id, e]) => sorted(slotNames(t[id])).join() !== sorted(e.slots).join())
				.map(([id]) => id);
			expect(wrong).toEqual([]);
		});
		it(`${key}: every word of the core’s closed sets`, () => {
			expect(sorted(Object.keys(LOCALE_WORDS[key].words))).toEqual(sorted(Object.keys(MSG_WORDS)));
		});
	}
});

/** Every template string of a locale's files, by file and path (for the lint and the verdicts). */
async function templatesOf(key: string): Promise<{ at: string; text: string; en?: string }[]> {
	const out: { at: string; text: string; en?: string }[] = [];
	const leaves = (v: unknown, at: string, push: (at: string, s: string) => void) => {
		if (typeof v === 'string') push(at, v);
		else if (v && typeof v === 'object' && !(v instanceof RegExp))
			for (const [k, x] of Object.entries(v)) leaves(x, `${at}.${k}`, push);
	};
	for (const f of FILES.filter((x) => x.key === key)) {
		const m = (await import(/* @vite-ignore */ path.resolve(f.file))) as Record<string, unknown>;
		const enFile = fileOf(f.table, CORE_LANGUAGE);
		const en =
			enFile && enFile !== f.file
				? ((await import(/* @vite-ignore */ path.resolve(enFile))) as Record<string, unknown>)
				: null;
		const enLeaves = new Map<string, string>();
		if (en)
			for (const [n, v] of Object.entries(en))
				leaves(v, `${bareName(n, CORE_LANGUAGE)}`, (at, s) => enLeaves.set(at, s));
		for (const [n, v] of Object.entries(m))
			leaves(v, `${bareName(n, key)}`, (at, s) =>
				out.push({ at: `${f.table}${key}.ts:${at}`, text: s, en: enLeaves.get(at) })
			);
	}
	return out;
}

describe('the lint, on every template of every checked locale', () => {
	for (const key of CHECKED) {
		const code = codeOfKey(key);
		it(`${key}: no suffix on a cited slot, every plural category, every case, no hand spacing`, async () => {
			const problems: string[] = [];
			for (const t of await templatesOf(key)) {
				// Keys and patterns of tables keyed by the core's text, and plain text, are not templates.
				if ([...KEYED_BY_CORE_TEXT, ...PLAIN_TEXT].some((s) => t.at.startsWith(s))) continue;
				for (const p of lintTemplate(t.text, code, {
					reference: t.en,
					timeSlots: timeSlotsOf(t.at)
				}))
					problems.push(`${t.at}: ${p}`);
			}
			expect(problems).toEqual([]);
		});
		it(`${key}: every word form a core template asks for is in the word table`, () => {
			// Not wired yet (planned): its own files are linted above; its words are checked once
			// its table joins the aggregator.
			if (!localeOfKey(key)) return void expect(fileOf('ui/msg/', key)).toBeDefined();
			const words = LOCALE_WORDS[key as LangKey].words as Record<string, WordEntry>;
			// A form is needed only of the words that can fill the slot: its family's (MSG_TABLE).
			const wordsOf = (id: string) => (slot: string) => {
				const family = MSG_TABLE[id]?.words?.[slot];
				if (!family) return null;
				return Object.fromEntries(
					Object.entries(words).filter(([w]) => MSG_WORD_FAMILY[w] === family)
				);
			};
			const problems = Object.entries(TEMPLATES[key as LangKey]).flatMap(([id, t]) =>
				lintTemplate(t as string, code, {
					wordsOf: wordsOf(id),
					timeSlots: timeSlotsOf(`ui/msg/:${id}`)
				}).map((p) => `${id}: ${p}`)
			);
			expect(problems).toEqual([]);
		});
	}
});

describe('no verdict in any locale’s own words', () => {
	for (const key of CHECKED) {
		const code = codeOfKey(key);
		it(`${key}: none of rules/${code}.ts’s verdict words`, async () => {
			const hits: string[] = [];
			const msgs = localeOfKey(key)
				? Object.entries(TEMPLATES[key as LangKey]).map(([id, text]) => ({
						at: `msg:${id}`,
						text: text as string
					}))
				: [];
			const { verdicts, disclaimers } = RULES[code];
			for (const t of [...(await templatesOf(key)), ...msgs]) {
				// The template's own words: no slot or selector names, no disclaimer ("that is not a
				// finding that the request is safe" says the opposite of a verdict).
				const own = disclaimers.reduce(
					(x, re) => x.replace(re, ' '),
					t.text.replace(/\{@?[\w^:.]+(?=[|}])/g, '{')
				);
				for (const re of verdicts) {
					const m = re.exec(own);
					if (m) hits.push(`${t.at}: “${m[0]}”`);
				}
			}
			expect(hits).toEqual([]);
		});
	}
	it('every registry locale has its rules file (data may be empty until it is written)', () => {
		expect(sorted(Object.keys(RULES))).toEqual(sorted(Object.keys(REGISTRY)));
	});
});
