/**
 * A message, worded (core round 24): the locale's template for its id, each slot rendered by its
 * type — an address short (the chip has the whole of it), an amount scaled and grouped, a time in
 * the locale's convention, a third party's words quoted (isolated, never re-worded), an identifier
 * as code. The same parts make the component (`Msg.svelte`) and the plain text (`msgText`).
 *
 * Adding a sentence: see `rust/crates/elume-core/src/inspect/msg.rs` (its id and English there; its
 * en and zh templates in `en.ts` and `zh.ts` here).
 */
import { exactAmount, groupInteger } from '#lib/format/amount.ts';
import { coreTitle } from '#lib/brief/titles/index.ts';
import { shortAddress } from '#lib/format/address.ts';
import { localTime } from '#lib/format/time.ts';
import { EN } from './en.ts';
import { ZH } from './zh.ts';
import { ID } from './id.ts';
import { VI } from './vi.ts';
import { KO } from './ko.ts';
import { JA } from './ja.ts';
import { IT } from './it.ts';
import { TR } from './tr.ts';
import { ES_MX } from './es-MX.ts';
import { FR } from './fr.ts';
import { DE } from './de.ts';
import { PT_BR } from './pt-BR.ts';
import { ZH_HK } from './zh-HK.ts';
import { RU } from './ru.ts';
import { ZH_TW } from './zh-TW.ts';
import { LOCALE_WORDS } from './words.ts';
import { LOCALES } from '../i18n/locales.ts';
import {
	baseOf,
	fill,
	listParts,
	parse,
	type Filled,
	type Node
} from '#lib/locale/text/template.ts';
import { quotedIn, typeset } from '#lib/locale/text/typeset.ts';
import type { Part } from '#lib/locale/text/part.ts';
import type { Msg, MsgValue, Templates } from './types.ts';
import { rowOfKey, type LangKey } from '#lib/locale/registry.ts';

export type { Part } from '#lib/locale/text/part.ts';
export { listParts, slotNames } from '#lib/locale/text/template.ts';
export { spaced } from '#lib/locale/text/typeset.ts';

/** Every served locale's templates (#lib/locale/registry.ts `LangKey`: a missing one is a type error). */
export const TEMPLATES = {
	en: EN,
	zh: ZH,
	id: ID,
	vi: VI,
	ko: KO,
	ja: JA,
	it: IT,
	tr: TR,
	'es-MX': ES_MX,
	fr: FR,
	de: DE,
	'pt-BR': PT_BR,
	'zh-HK': ZH_HK,
	ru: RU,
	'zh-TW': ZH_TW
} satisfies Record<LangKey, Templates>;

/**
 * The template's top-level pieces: literal text and placeholders, in order (`template.ts` has
 * the whole language: selectors, word forms, context values).
 */
export function pieces(
	template: string
): ({ text: string } | { slot: string; forms?: string[]; capital?: boolean })[] {
	return parse(template).map((n) =>
		'text' in n
			? { text: n.text }
			: {
					slot: n.slot,
					...('cases' in n
						? { forms: n.cases.map((c) => c.body.map((b) => ('text' in b ? b.text : '')).join('')) }
						: {}),
					...(n.capital ? { capital: true } : {})
				}
	);
}

const grouped = (n: unknown, intl: string) => {
	try {
		return groupInteger(BigInt(String(n)), intl);
	} catch {
		return String(n);
	}
};

/** "2^256 − 1" for the largest value of a uint type (64 bits and up), else null. */
export function maxOf(digits: string): string | null {
	if (!/^\d{20,}$/.test(digits)) return null;
	const n = BigInt(digits) + 1n;
	for (const bits of [256, 224, 192, 160, 128, 96, 64])
		if (n === 1n << BigInt(bits)) return `2^${bits} − 1`;
	return null;
}

/** Raw units scaled by `decimals`: the exact decimal, never rounded. */
export function scaled(raw: string, decimals: number): string {
	if (!/^\d+$/.test(raw) || decimals <= 0) return raw;
	const s = raw.padStart(decimals + 1, '0');
	const int = s.slice(0, s.length - decimals);
	const frac = s.slice(s.length - decimals).replace(/0+$/, '');
	return frac ? `${int}.${frac}` : int;
}

const shortHex = (h: string, keep = 10) =>
	h.length > keep * 2 + 2 ? `${h.slice(0, keep)}…${h.slice(-8)}` : h;

/**
 * The form of a plural word for the count `n` in the locale: forms named by their CLDR category
 * (`zero:…|one:…|two:…|few:…|many:…|other:…`) or an exact value (`=0:…`), or two unnamed forms
 * read as one|other. A category the template lacks falls to `other`.
 */
export function pluralForm(forms: string[], n: number, intl: string): string {
	const node = parse(`{n|${forms.join('|')}}`)[0];
	if (!node || 'text' in node || !('cases' in node)) return '';
	return fill([node], () => ({ parts: [], count: n }), intl)
		.map((p) => p.text)
		.join('');
}

/**
 * A span of time in its largest whole unit ("3 days", "3 天"), worded by `Intl` (CLDR's plural
 * forms for every locale): the number and the unit as separate parts, so the typography pass
 * spaces them the locale's way.
 */
export function durationParts(seconds: number, intl: string): Part[] {
	const units: [number, string][] = [
		[86_400, 'day'],
		[3_600, 'hour'],
		[60, 'minute'],
		[1, 'second']
	];
	for (const [s, unit] of units)
		if (seconds >= s || s === 1) {
			const n = Math.floor(seconds / s);
			const fmt = new Intl.NumberFormat(intl, {
				style: 'unit',
				unit,
				unitDisplay: 'long',
				useGrouping: 'always'
			});
			return fmt
				.formatToParts(n)
				.filter((p) => p.value)
				.map((p) => ({ kind: 'text' as const, text: p.value }));
		}
	return [{ kind: 'text', text: String(seconds) }];
}

const text = (t: string): Part[] => [{ kind: 'text', text: t }];

function valueParts(v: MsgValue, code: LangKey, intl: string): Part[] {
	const w = LOCALE_WORDS[code];
	switch (v.kind) {
		case 'Address':
			return [{ kind: 'address', text: shortAddress(v.address), address: v.address }];
		case 'Amount': {
			const d = v.decimals == null ? null : Number(v.decimals);
			const exact = d == null ? grouped(v.raw, intl) : exactAmount(scaled(v.raw, d), intl);
			// Number and symbol never broken apart (a no-break space, in every locale).
			const shown = v.symbol ? `${exact}\u00a0${v.symbol}` : exact;
			return [{ kind: 'amount', text: shown, full: shown }];
		}
		case 'Count':
		case 'Bytes':
			return text(grouped(v.n, intl));
		case 'Ordinal':
			return text(w.ordinal(Number(v.n), intl));
		case 'Big': {
			// The largest value of a type ("2^256 − 1"), not 78 digits; the digits on hover.
			const full = grouped(v.digits, intl);
			const max = maxOf(v.digits);
			return [max ? { kind: 'amount', text: max, full } : { kind: 'text', text: full }];
		}
		case 'Block':
			// Grouped, as every other number on the page ("block 26,469,551" in the steps).
			return text(grouped(v.number, intl));
		case 'Time':
			return text(localTime(Number(v.unix), intl));
		case 'Duration':
			return durationParts(Number(v.seconds), intl);
		case 'Hash':
			// Whole: a digest is compared digit by digit with a wallet's.
			return [{ kind: 'code', text: v.hash, full: v.hash }];
		case 'Selector':
			return [{ kind: 'code', text: v.selector, full: v.selector }];
		case 'Function':
			return [{ kind: 'code', text: v.signature, full: v.signature }];
		case 'Hex':
			return [{ kind: 'code', text: shortHex(v.hex), full: v.hex }];
		case 'Ident':
			return [{ kind: 'code', text: v.ident, full: v.ident }];
		case 'Name':
			// A proper name (a protocol's, a channel's): as it is, in every language.
			return [{ kind: 'name', text: v.name }];
		case 'Label':
			// One of the core's labels ("Safe tx gas", "Gives 3"): through the titles channel, as the
			// same label is said standing alone (the core's English where that channel lacks it).
			return text(coreTitle(v.label, code, intl).text);
		case 'Quote':
			return [{ kind: 'quote', text: v.text, by: w.quoteBy[v.by.kind] }];
		case 'Nested':
			// The nodes asked and their raw errors: a plain phrase, the raw list folded (D8).
			if (v.msg.id.kind === 'RpcAttempts')
				return [
					{
						kind: 'folded',
						text: foldedWords(code).attempts,
						full: msgTextOf(msgParts(v.msg, code, intl), code)
					}
				];
			return msgParts(v.msg, code, intl);
		case 'List': {
			const items = v.items.map((x) => valueParts(x, code, intl));
			if (v.sep.kind === 'AndBare') return listParts(items, intl);
			const sep = w.seps[v.sep.kind];
			return items.flatMap((x, i) => [...(i ? text(sep) : []), ...x]);
		}
		case 'Word':
			return text(baseOf(w.words[v.word.kind]));
		case 'Flag':
			// A yes or no the template selects its words by; never shown itself.
			return [];
	}
}

/**
 * A number of any size, as a plural selector reads it: exact where it fits a double's integers;
 * else a number with the same last six digits (every CLDR rule looks at the last digits, and at
 * whether the number is a multiple of a million), above a million.
 */
export function pluralCount(digits: string): number {
	if (!/^\d+$/.test(digits)) return Number.NaN;
	if (digits.length <= 15) return Number(digits);
	return 1_000_000 + Number(digits.slice(-6));
}

/** A slot's value, filled: its parts, and what a selector or a form request reads from it. */
function filled(v: MsgValue, code: LangKey, intl: string): Filled {
	const parts = valueParts(v, code, intl);
	switch (v.kind) {
		case 'Count':
		case 'Bytes':
			return { parts, count: Number(v.n) };
		case 'Duration':
			return { parts, count: Number(v.seconds) };
		case 'Big':
			return { parts, count: pluralCount(v.digits) };
		case 'Word':
			// A selector reads the word by its name (`{x|AccountYours:…|other:…}`), else by its gender.
			return { parts, key: v.word.kind, word: LOCALE_WORDS[code].words[v.word.kind] };
		case 'Flag':
			return { parts, key: String(v.on) };
		case 'Nested':
			// A nested message's id: a template may select on what kind of value it is
			// (`{until|TimeNeverLargest:…|other:until {until}}`: never "until never").
			return { parts, key: v.msg.id.kind };
		default:
			return { parts };
	}
}

/** A template read once (the parse is the same for every rendering). */
const PARSED = new Map<string, Node[]>();
const parsed = (t: string) => {
	let n = PARSED.get(t);
	if (!n) PARSED.set(t, (n = parse(t)));
	return n;
};

/** Is the slot quoted by the template's own marks around it (“{x}”)? Its quote is then not marked again. */
function markedAround(nodes: Node[]): Set<string> {
	const out = new Set<string>();
	nodes.forEach((n, i) => {
		const before = nodes[i - 1];
		const after = nodes[i + 1];
		if (
			!('text' in n) &&
			before &&
			'text' in before &&
			/[“"「«„]$/.test(before.text) &&
			after &&
			'text' in after &&
			/^[”"」»“]/.test(after.text)
		)
			out.add(n.slot);
	});
	return out;
}

/**
 * Context values a template may select on (`{@who|signer:…|observer:…}`) without being one of
 * the message's slots.
 */
export type MsgContext = Partial<Record<'who', string>>;

/** The message as parts, in `code` (a served locale's key), through the locale's typography pass. */
export function msgParts(m: Msg, code: LangKey, intl: string, ctx: MsgContext = {}): Part[] {
	const template = TEMPLATES[code][m.id.kind];
	if (template == null) return [{ kind: 'text', text: '' }];
	const nodes = parsed(template);
	const marked = markedAround(nodes);
	const out = fill(
		nodes,
		(name) => {
			if (name.startsWith('@')) {
				const k = ctx[name.slice(1) as keyof MsgContext];
				return k == null ? undefined : { parts: [], key: k };
			}
			const s = m.slots.find((x) => x.name === name);
			if (!s) return undefined;
			const f = filled(s.value, code, intl);
			return marked.has(name)
				? { ...f, parts: f.parts.map((x) => (x.kind === 'quote' ? { ...x, marked: true } : x)) }
				: f;
		},
		intl
	);
	return typeset(out, rowOfKey(code));
}

/** The interface's words for folded detail (u23 D8), in `code`'s messages (English if not served). */
export const foldedWords = (code: LangKey): { attempts: string; detail: string } => {
	const m = (LOCALES.find((l) => l.code === code) ?? LOCALES.find((l) => l.code === 'en'))!
		.messages;
	return { attempts: m.common.foldedAttempts, detail: m.common.foldedDetail };
};

/** A quote's marks in the locale. */
export const quoted = (text: string, code: LangKey = 'en') => quotedIn(rowOfKey(code), text);

/** Parts as one plain text (a quote in its marks). */
export const msgTextOf = (parts: Part[], code: LangKey = 'en'): string =>
	parts.map((p) => (p.kind === 'quote' && !p.marked ? quoted(p.text, code) : p.text)).join('');

/** The message as one plain text (a quote in its marks), in `code`. */
export const msgText = (m: Msg, code: LangKey, intl: string, ctx: MsgContext = {}): string =>
	msgTextOf(msgParts(m, code, intl, ctx), code);
