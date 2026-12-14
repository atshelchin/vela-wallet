/**
 * Amounts for people: the core's exact decimal, shown with the locale's
 * group separators and cut short, never rounded. At most six significant
 * digits ("12.5317", "0.00125329"); from 1,000 up, the whole part grouped
 * and at most two decimals ("22,662.70" shows as "22,662.7"). Cutting only
 * ever drops digits, so the shown value is never more than the exact one.
 * The exact value stays available (`full`) for the tooltip, the accessible
 * name and copying.
 *
 * Anything that is not a plain decimal ("unlimited (the largest uint256)",
 * a raw text the core could not scale) is passed through unchanged.
 */

export interface Shown {
	/** What the row shows. */
	text: string;
	/** The exact value, grouped, nothing dropped. */
	full: string;
	/** Digits were dropped: show the "…" affordance. */
	cut: boolean;
	/** The input parsed as a plain decimal. */
	numeric: boolean;
}

const DECIMAL = /^([+\-−]?)(\d+)(?:\.(\d+))?$/;

/**
 * Groups the integer digits the locale's way (BigInt, so any size), always: Italian (and
 * peninsular Spanish) `Intl` leaves a four-digit number ungrouped ("1234,5"); an amount is
 * grouped whatever its size, so digits line up and read the same way across a page.
 */
function group(int: string, intl: string): string {
	try {
		return new Intl.NumberFormat(intl, { useGrouping: 'always' }).format(BigInt(int));
	} catch {
		return int;
	}
}

const GROUPED = new Map<string, Intl.NumberFormat>();

/**
 * An integer (a count, a nonce, a block) grouped as amounts are, always: Italian `Intl` leaves a
 * four-digit number ungrouped ("1234") where an amount beside it reads "1.234"; one rule on a page.
 */
export function groupInteger(n: number | bigint, intl: string): string {
	let f = GROUPED.get(intl);
	if (!f) GROUPED.set(intl, (f = new Intl.NumberFormat(intl, { useGrouping: 'always' })));
	return f.format(n);
}

function decimalSeparator(intl: string): string {
	try {
		return (
			new Intl.NumberFormat(intl).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
		);
	} catch {
		return '.';
	}
}

export function showAmount(value: string, intl = 'en', digits = 6): Shown {
	const m = DECIMAL.exec(value.trim().replace(/,/g, ''));
	if (!m) return { text: value, full: value, cut: false, numeric: false };
	const sign = m[1] ? (m[1] === '+' ? '+' : '−') : '';
	const int = m[2].replace(/^0+(?=\d)/, '');
	const frac = (m[3] ?? '').replace(/0+$/, '');
	const dot = decimalSeparator(intl);
	const full = `${sign}${group(int, intl)}${frac ? dot + frac : ''}`;
	let kept: string;
	if (int.length >= 4) {
		// 1,000 and up: the whole part, and at most two decimals.
		kept = frac.slice(0, 2);
	} else if (int !== '0') {
		kept = frac.slice(0, Math.max(0, digits - int.length));
	} else {
		// Below 1: `digits` significant digits after the leading zeros.
		const lead = /^0*/.exec(frac)![0].length;
		kept = frac.slice(0, lead + digits);
	}
	kept = kept.replace(/0+$/, '');
	const cut = kept.length < frac.length;
	const text = `${sign}${group(int, intl)}${kept ? dot + kept : ''}`;
	return { text, full, cut, numeric: true };
}

/**
 * The exact value, grouped, every significant decimal: what the steps show (and the default
 * wherever an amount is not explicitly shortened).
 */
export const exactAmount = (value: string, intl = 'en') => showAmount(value, intl).full;

/**
 * An amount shortened for reading, only where a card or a headline explicitly asks for it: cut
 * (never rounded) to as few significant digits as keep it within one part in a
 * million of the exact value, at least 4 and at most 12. So 0.099999999999999999
 * reads "0.0999999999…" rather than a "0.09999" that is off by 10^13 wei.
 */
export function readable(value: string, intl = 'en'): Shown {
	const m = DECIMAL.exec(value.trim().replace(/,/g, ''));
	if (!m) return { text: value, full: value, cut: false, numeric: false };
	const int = m[2].replace(/^0+(?=\d)/, '');
	const frac = (m[3] ?? '').replace(/0+$/, '');
	const digits = `${int}${frac}`.replace(/^0+/, '');
	if (!digits) return showAmount(value, intl, 4);
	const exact = BigInt(digits);
	let sig = 4;
	for (; sig < 12 && sig < digits.length; sig++) {
		const kept = BigInt(digits.slice(0, sig).padEnd(digits.length, '0'));
		// Within one part in a million of the exact value.
		if ((exact - kept) * 1_000_000n < exact) break;
	}
	// Cut to `sig` significant digits; the integer part is never cut.
	const cutValue =
		int === '0'
			? null
			: int.length >= sig || !frac.slice(0, sig - int.length)
				? `${m[1]}${int}`
				: `${m[1]}${int}.${frac.slice(0, sig - int.length)}`;
	const shown = cutValue
		? (() => {
				const s = showAmount(cutValue, intl);
				return { ...s, text: s.full };
			})()
		: showAmount(value, intl, Math.min(sig, digits.length));
	const full = showAmount(value, intl).full;
	const cut = shown.text !== full;
	// A shortened form is marked as such: "≈" before it, the exact value (`full`) one tap away.
	return { ...shown, text: cut ? `≈${shown.text}` : shown.text, full, cut };
}
