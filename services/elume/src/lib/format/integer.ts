/**
 * A unit-less integer as an argument shows it (the one formatter for them): its digits grouped
 * up to 24 digits; a longer one (a packed value, a uint256 of flags) is never shortened into
 * anything that looks like an address — it is said by its type and length ("uint256 · 78 位数"),
 * its whole value (decimal and hex, copyable) in the step's argument table. Never decimals
 * guessed, never read as an address.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import { say } from '#lib/locale/text/say.ts';
import { FORMAT_WORDS } from './words.ts';
import { groupInteger } from './amount.ts';

export const INTEGER_DIGITS = 24;

export type IntegerShown =
	| { kind: 'grouped'; text: string }
	| { kind: 'long'; digits: number }
	| { kind: 'other'; text: string };

export function integerArg(value: string, intl = 'en'): IntegerShown {
	if (!/^\d+$/.test(value)) return { kind: 'other', text: value };
	const n = BigInt(value);
	const digits = n.toString();
	return digits.length <= INTEGER_DIGITS
		? { kind: 'grouped', text: groupInteger(n, intl) }
		: { kind: 'long', digits: digits.length };
}

/** A long integer by its type and length ("uint256 · 78 位数" / "uint256 · 78 digits"). */
export const longInteger = (ty: string, digits: number, code: LangKey) =>
	say(code, FORMAT_WORDS[code].longInteger, { ty: ty || 'uint', n: digits });
