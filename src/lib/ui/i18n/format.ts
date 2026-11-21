/**
 * Formatting helpers a message file uses for anything with a number, a
 * plural or a date: never string concatenation in components.
 */
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export function pluralFor(intl: string) {
	const rules = new Intl.PluralRules(intl);
	const numbers = new Intl.NumberFormat(intl);
	/** `n` formatted, then the form for it: `count(3, {one: 'fact', other: 'facts'})` → "3 facts". */
	const count = (n: number, forms: PluralForms, join = ' ') =>
		`${numbers.format(n)}${join}${forms[rules.select(n)] ?? forms.other}`;
	const form = (n: number, forms: PluralForms) => forms[rules.select(n)] ?? forms.other;
	return { count, form, number: (n: number) => numbers.format(n) };
}

import { localTime } from '#lib/format/time.ts';

export { localTime };

export function dateFor(intl: string) {
	const day = new Intl.DateTimeFormat(intl, {
		year: 'numeric',
		month: 'long',
		day: 'numeric',
		timeZone: intl.toLowerCase().startsWith('zh') ? 'Asia/Shanghai' : 'UTC'
	});
	return {
		day: (seconds: number) => day.format(new Date(seconds * 1000)),
		time: (ms: number) => localTime(ms / 1000, intl)
	};
}

/** A list joined the locale's way ("a, b and c" / "a、b和c"). */
export function listFor(intl: string) {
	const list = new Intl.ListFormat(intl, { style: 'long', type: 'conjunction' });
	return (items: string[]) => list.format(items);
}
