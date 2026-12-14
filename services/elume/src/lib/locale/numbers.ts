/**
 * Numbers, amounts, percentages, plural categories, quotation marks and label punctuation per
 * locale, from the registry row and `Intl` (no strings, no translation: every registry locale
 * works here whatever its status). Part of the formatting module (format.ts re-exports all of
 * it); importable on its own by server and AI code, which must not reach the interface's modules
 * (this one imports none).
 */
import { exactAmount, readable, showAmount } from '#lib/format/amount.ts';
import { REGISTRY, type LocaleCode } from './registry.ts';

const intlOf = (code: LocaleCode) => REGISTRY[code].intl;

/** A number, grouped the locale's way: "1,234,567.5", "1.234.567,5", "1 234 567,5". */
export function formatNumber(code: LocaleCode, n: number | bigint, maxDecimals = 20): string {
	return new Intl.NumberFormat(intlOf(code), {
		useGrouping: 'always',
		maximumFractionDigits: maxDecimals
	}).format(n);
}

/** A share as a percentage, the locale's way: "24.6%", "24,6 %", "%24,6". */
export function formatPercent(code: LocaleCode, ratio: number, maxDecimals = 1): string {
	return new Intl.NumberFormat(intlOf(code), {
		style: 'percent',
		maximumFractionDigits: maxDecimals
	}).format(ratio);
}

/** The CLDR plural category of `n` (what a template selects its noun form by). */
export const pluralOf = (code: LocaleCode, n: number): Intl.LDMLPluralRule =>
	new Intl.PluralRules(intlOf(code)).select(n);

export type AmountMode = 'exact' | 'card' | 'readable';

/**
 * A core amount (an exact decimal string) in the locale's digits, with amount.ts's rules:
 * `exact` every significant digit; `card` the card's shortening (cut, never rounded); `readable`
 * shortened to within a millionth, marked "≈" when shortened. With a symbol, joined by a
 * no-break space ("128.81 USDT", never broken between the two). Anything that is not a plain
 * decimal is returned as is.
 */
export function formatAmount(
	code: LocaleCode,
	value: string,
	symbol?: string,
	mode: AmountMode = 'exact'
): string {
	const intl = intlOf(code);
	const text =
		mode === 'exact'
			? exactAmount(value, intl)
			: mode === 'card'
				? showAmount(value, intl).text
				: readable(value, intl).text;
	return symbol ? `${text}\u00a0${symbol}` : text;
}

/**
 * Reads a number written the locale's way back: "1.234,5" in de is 1234.5, "1 234,5" in fr is
 * 1234.5, "1,234.5" in en is 1234.5; the grouping is optional ("1234,5"); a sign may lead.
 * Null when the text is not one number in that convention (so "1.234,5" in en is null, never a
 * misread 1.234). For the AI path's figure checks in decimal-comma locales.
 */
export function parseNumber(code: LocaleCode, text: string): number | null {
	const { decimal, group } = REGISTRY[code].numbers;
	const s = text.trim().replace(/^[−–]/, '-');
	const g = group === '\u00a0' || group === '\u202f' ? '[\\u00a0\\u202f ]' : escape(group);
	const d = escape(decimal);
	const re = new RegExp(`^([+-]?)(\\d{1,3}(?:${g}\\d{3})+|\\d+)(?:${d}(\\d+))?$`);
	const m = re.exec(s);
	if (!m) return null;
	const int = m[2].replace(new RegExp(g, 'g'), '');
	const n = Number(`${m[1]}${int}${m[3] ? `.${m[3]}` : ''}`);
	return Number.isFinite(n) ? n : null;
}

/** A pattern that finds the locale's numbers inside a text (for scanning a sentence). */
export function numberPattern(code: LocaleCode): RegExp {
	const { decimal, group } = REGISTRY[code].numbers;
	const g = group === '\u00a0' || group === '\u202f' ? '[\\u00a0\\u202f ]' : escape(group);
	return new RegExp(`[+\\-−]?(?:\\d{1,3}(?:${g}\\d{3})+|\\d+)(?:${escape(decimal)}\\d+)?`, 'g');
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Words quoted the locale's way: “x” · 「x」 · « x » · „x“ (nested: the inner marks). */
export function quote(code: LocaleCode, text: string, nested = false): string {
	const [open, close, innerOpen, innerClose] = REGISTRY[code].quotes;
	return nested ? `${innerOpen}${text}${innerClose}` : `${open}${text}${close}`;
}

/** Between a label and its value: ": ", "：", " : " (fr, with a no-break space). */
export const colon = (code: LocaleCode): string => REGISTRY[code].colon;

/** A parenthetical after a word: "word (note)", "词（说明）". */
export const aside = (code: LocaleCode, text: string): string =>
	REGISTRY[code].aside === 'fullwidth' ? `（${text}）` : ` (${text})`;
