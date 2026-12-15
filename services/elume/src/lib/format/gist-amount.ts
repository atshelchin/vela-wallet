/**
 * The one formatter for a core amount (`GistAmount`) shown as a value beside its token (the card's
 * things, the steps' digests): its exact `value` as read (grouped), with the core's own flags said —
 * raw units (the token's decimals not applied), at least / at most, an increase, unlimited — and
 * `near` (the core's rounded value for reading) only when the core gives one, marked "约 / about".
 * Never a flag dropped, never a raw count shown as whole tokens.
 */
import { groupInteger, readable } from './amount.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { keyOfIntl } from '#lib/locale/dates.ts';
import { say } from '#lib/locale/text/say.ts';
import { FORMAT_WORDS } from './words.ts';

export interface AmountLike {
	text?: string;
	value?: string | null;
	near?: string | null;
	unlimited?: boolean;
	raw?: boolean;
	at_least?: boolean;
	at_most?: boolean;
	increase?: boolean;
}

/** The amount, said: "约 0.1", "至少 1,000,000（原始单位）", "无上限". */
export function amountShown(a: AmountLike, intl: string, code: LangKey = keyOfIntl(intl)) {
	const t = FORMAT_WORDS[code].amount;
	// The amount is a cited value inside the qualifier's template.
	const w = (template: string, n: string) => say(code, template, { n });
	if (a.unlimited) return t.unlimited;
	const exact = a.value ?? a.text ?? '';
	let s: string;
	if (a.raw) s = w(t.raw, /^\d+$/.test(exact) ? groupInteger(BigInt(exact), intl) : exact);
	else if (a.near) s = w(t.near, readable(a.near, intl).text);
	else s = readable(exact, intl).full;
	if (a.at_least) s = w(t.atLeast, s);
	else if (a.at_most) s = w(t.atMost, s);
	if (a.increase) s = w(t.increase, s);
	return s;
}
