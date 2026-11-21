/**
 * Plain-language rules: style, not faithfulness. They may reject a statement
 * and ask for a rewrite (strict `review`), but never stand in for a
 * faithfulness rule, and the lenient safety net never drops on them.
 *
 * Lengths are counted in display units (a CJK character counts 2), against
 * the limits of the explanation's locale (locales.ts).
 */
import {
	ALL_GLOSS_MARKERS,
	ALL_JARGON,
	EXPLAIN_LOCALES,
	type ExplainLocaleCode
} from './locales.ts';

/** Limits the same in every locale (sentence length is per locale, locales.ts). */
export const PLAIN = {
	/** Addresses per sentence (3 when one cited item names all three). */
	addresses: 2,
	/** A raw integer this long is unreadable. */
	digits: 20,
	/** The locale's sentence length is the target the writer is given ("about"); the check allows this much over it. */
	slack: 1.15
} as const;

export interface StyleProblem {
	rule:
		| 'plain_headline'
		| 'plain_length'
		| 'plain_addresses'
		| 'plain_number'
		| 'plain_jargon'
		| 'plain_provenance';
	message: string;
}

const CJK = /[⺀-鿿가-힯豈-﫿＀-￯]/g;
export const displayLength = (text: string): number => text.length + (text.match(CJK)?.length ?? 0);

/** `0x1234…abcd`: the first and the last 4–8 hex digits of an address. */
export const SHORT_ADDRESS = /\b0x([0-9a-f]{4,8})(?:…|\.{3})([0-9a-f]{4,8})(?![0-9a-z])/gi;
const FULL_ADDRESS = /\b0x[0-9a-f]{40}(?![0-9a-z])/gi;

/** Distinct addresses written in `text`, full or short. */
export function addressCount(text: string): number {
	const full = new Set((text.match(FULL_ADDRESS) ?? []).map((a) => a.toLowerCase()));
	const short = new Set((text.match(SHORT_ADDRESS) ?? []).map((a) => a.toLowerCase()));
	return full.size + short.size;
}

const SIGNATURE =
	/\b[A-Za-z_]\w*\((?:\s*(?:address|u?int\d*|bytes\d*|bool|string|tuple)(?:\[\d*\])*\s*,?)+\)/;
const SELECTOR = /\b0x[0-9a-f]{8}(?![0-9a-z])/i;

const escape = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** What may follow a term to explain it, in any registered locale. */
const GLOSS_AFTER = new RegExp(`^.{0,30}?(?:${ALL_GLOSS_MARKERS.map(escape).join('|')})`, 's');
const GLOSS_BEFORE = /(?:\(|（)[^()（）]{0,30}$/;

/**
 * Terms a non-technical reader cannot be expected to know (locales.ts),
 * in any language. Allowed with a gloss: in parentheses, or followed closely
 * by a gloss marker ("(…)", a dash, "i.e.", "即"…).
 */
/** Provenance words of any registered locale in `text`. */
export function provenanceIn(text: string): string[] {
	const found = Object.values(EXPLAIN_LOCALES).flatMap((l) =>
		l.provenance.flatMap(
			(re) => text.match(new RegExp(re.source, re.flags.includes('i') ? 'gi' : 'g')) ?? []
		)
	);
	return [...new Set(found)];
}

export function jargonIn(text: string): string[] {
	const found: [number, string][] = [];
	for (const { term } of ALL_JARGON) {
		for (const m of text.matchAll(new RegExp(term.source, 'gi'))) {
			const before = text.slice(0, m.index);
			const after = text.slice(m.index + m[0].length);
			if (!GLOSS_AFTER.test(after) && !GLOSS_BEFORE.test(before)) found.push([m.index, m[0]]);
		}
	}
	return [...new Set(found.sort((a, b) => a[0] - b[0]).map(([, term]) => term))];
}

/** The plain wording the locale offers for `term`, if any. */
function glossOf(term: string, locale: ExplainLocaleCode): string | undefined {
	const j = ALL_JARGON.find((x) => new RegExp(`^(?:${x.term.source})$`, 'i').test(term));
	return j?.plain[locale] ?? Object.values(j?.plain ?? {})[0];
}

/** Style problems of one statement. */
export interface StyleContext {
	/** Where the statement sits. */
	part?: string;
	/** A cited item is a risk or an unknown: its provenance may be the point. */
	citesRisk?: boolean;
	/** Addresses allowed in the sentence (3 when one cited item holds all three). */
	maxAddresses?: number;
}

/** CJK characters, punctuation aside. */
const CJK_CHAR = /[\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff]/g;
/**
 * How long a sentence reads: words in English; in Chinese, CJK characters plus
 * the other words among them (an address or a symbol counts one).
 */
export function sentenceLength(text: string, locale: ExplainLocaleCode): number {
	if (locale === 'en') return text.split(/\s+/).filter(Boolean).length;
	const cjk = text.match(CJK_CHAR)?.length ?? 0;
	const words = text.replace(CJK_CHAR, ' ').match(/[A-Za-z0-9][\w.…:/-]*/g)?.length ?? 0;
	return cjk + words;
}

/** More than one sentence: a sentence end before the last character. */
const SENTENCE_END = /[。！？!?]|\.(?=\s+[A-Z])/;
export const sentences = (text: string): number =>
	1 +
	(text
		.trim()
		.replace(/[。！？!?.；;]+$/, '')
		.match(new RegExp(SENTENCE_END.source, 'g'))?.length ?? 0);

export function styleOf(
	text: string,
	headline: boolean,
	locale: ExplainLocaleCode = 'en',
	context: StyleContext = {}
): StyleProblem[] {
	const target = EXPLAIN_LOCALES[locale].sentence;
	const limit = Math.ceil(target * PLAIN.slack);
	const maxAddresses = context.maxAddresses ?? PLAIN.addresses;
	const out: StyleProblem[] = [];
	const len = sentenceLength(text, locale);
	const unit = locale === 'en' ? 'words' : 'characters';
	if (len > limit) {
		out.push({
			rule: 'plain_length',
			message: `${len} ${unit} (about ${target} at most): one short sentence, the way you would say it to a friend. Details stay in the report.`
		});
	}
	if (sentences(text) > 1) {
		out.push({
			rule: 'plain_length',
			message: 'More than one sentence: each part is ONE sentence.'
		});
	}
	if (SIGNATURE.test(text) || (headline && SELECTOR.test(text))) {
		out.push({
			rule: headline ? 'plain_headline' : 'plain_jargon',
			message:
				'A function signature or selector means nothing to the reader: say what the person agrees to, in terms of their assets and permissions.'
		});
	}
	if (addressCount(text) > maxAddresses) {
		out.push({
			rule: 'plain_addresses',
			message: `More than ${maxAddresses} addresses in one sentence (3 only when one cited item names all three): name the party that matters, use roles ("the spender", "对方") for the rest.`
		});
	}
	const long = text.replace(/\b0x[0-9a-f]+/gi, ' ').match(new RegExp(`\\d{${PLAIN.digits},}`, 'g'));
	if (long) {
		out.push({
			rule: 'plain_number',
			message: `${long[0]} is a ${long[0].length}-digit raw number nobody can read. If the cited item says it is the largest possible value or unlimited, say "unlimited" / "无限"; otherwise describe it ("the amount the order states") and leave the figure to the report.`
		});
	}
	if (!context.citesRisk) {
		const noise = provenanceIn(text);
		if (noise.length > 0) {
			out.push({
				rule: 'plain_provenance',
				message: `${noise.map((n) => `"${n}"`).join(', ')}: technical provenance (compiler, commit, source file, decoding, byte counts, gas, block numbers) stays in the report. Say what it means for the person.`
			});
		}
	}
	const jargon = jargonIn(text);
	if (jargon.length > 0) {
		const hints = jargon.flatMap((j) => {
			const plain = glossOf(j, locale);
			return plain ? [`for "${j}" say "${plain}"`] : [];
		});
		out.push({
			rule: 'plain_jargon',
			message: `${jargon.map((j) => `"${j}"`).join(', ')}: technical term(s) a friend would not use. Leave them out, or say it in everyday words${hints.length ? `: ${hints.join('; ')}` : ''}.`
		});
	}
	return out;
}
