/**
 * The formatting module: everything a page shows that has a number, a date, a list or a quotation
 * mark, per locale, from the registry row and `Intl` (formatting needs no translation, so every
 * registry locale works here whatever its status; format.spec.ts pins the output of all of them).
 *
 * - numbers: the locale's decimal mark and grouping (`useGrouping: 'always'`, so Italian groups
 *   four-digit amounts too); `parseNumber` reads them back;
 * - token amounts: amount.ts's own rules (cut, never rounded; "≈" before a shortened value), in
 *   the locale's digits, the symbol after a no-break space;
 * - percentages, plural categories, lists (`Intl.ListFormat`), quotation marks, the label colon,
 *   a parenthetical;
 * - dates and times (dates.ts): the reader's zone, its offset stated;
 * - the CJK–Latin spacing of msg/render.ts (`spaced`), for the locales whose house style has it.
 */
import { spaced } from './text/typeset.ts';
import type { Part } from './text/part.ts';
import { REGISTRY, type LocaleCode } from './registry.ts';

export {
	aside,
	colon,
	formatAmount,
	formatNumber,
	formatPercent,
	numberPattern,
	parseNumber,
	pluralOf,
	quote,
	type AmountMode
} from './numbers.ts';
export {
	formatAge,
	formatClock,
	formatDateTime,
	formatDay,
	formatDuration,
	localeOfIntl,
	sameDay,
	zoneLabel
} from './dates.ts';

const intlOf = (code: LocaleCode) => REGISTRY[code].intl;

/**
 * Items joined the locale's way ("USDC, Permit2, and ETH", "USDC、Permit2 和 ETH"), with the
 * locale's CJK–Latin spacing applied after `Intl` joined them.
 */
export function formatList(
	code: LocaleCode,
	items: readonly string[],
	type: 'conjunction' | 'disjunction' | 'unit' = 'conjunction'
): string {
	const parts = new Intl.ListFormat(intlOf(code), { type, style: 'long' }).formatToParts([
		...items
	]);
	if (!REGISTRY[code].cjkSpacing) return parts.map((p) => p.value).join('');
	return spaceParts(
		code,
		parts.map((p): Part =>
			p.type === 'element' ? { kind: 'name', text: p.value } : { kind: 'text', text: p.value }
		)
	)
		.map((p) => p.text)
		.join('');
}

/**
 * The CJK–Latin spacing rule (msg/render.ts `spaced`: a space where a Chinese character meets a
 * Latin letter or a digit at a boundary between parts, none around quotation marks), for the
 * locales whose house style has it; other locales' parts are returned unchanged (no space is
 * ever inserted in Japanese, or before a Korean particle).
 */
export function spaceParts(code: LocaleCode, parts: Part[]): Part[] {
	return REGISTRY[code].cjkSpacing ? spaced(parts) : parts;
}

/** Pieces of text joined with the locale's CJK–Latin spacing at each boundary. */
export function spaceJoin(code: LocaleCode, pieces: readonly string[]): string {
	return spaceParts(
		code,
		pieces.map((text): Part => ({ kind: 'text', text }))
	)
		.map((p) => p.text)
		.join('');
}
