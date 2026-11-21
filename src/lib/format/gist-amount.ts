/**
 * The one formatter for a core amount (`GistAmount`) shown as a value beside its token (the card's
 * things, the steps' digests): its exact `value` as read (grouped), with the core's own flags said —
 * raw units (the token's decimals not applied), at least / at most, an increase, unlimited — and
 * `near` (the core's rounded value for reading) only when the core gives one, marked "约 / about".
 * Never a flag dropped, never a raw count shown as whole tokens.
 */
import { readable } from './amount.ts';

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

interface Words {
	unlimited: string;
	raw: (n: string) => string;
	near: (n: string) => string;
	atLeast: (n: string) => string;
	atMost: (n: string) => string;
	increase: (n: string) => string;
}

const WORDS: Record<string, Words> = {
	zh: {
		unlimited: '无上限',
		raw: (n) => `${n}（原始单位）`,
		near: (n) => `约 ${n}`,
		atLeast: (n) => `至少 ${n}`,
		atMost: (n) => `最多 ${n}`,
		increase: (n) => `增加 ${n}`
	},
	en: {
		unlimited: 'no limit',
		raw: (n) => `${n} (raw units)`,
		near: (n) => `about ${n}`,
		atLeast: (n) => `at least ${n}`,
		atMost: (n) => `at most ${n}`,
		increase: (n) => `${n} more`
	}
};

/** The amount, said: "约 0.1", "至少 1,000,000（原始单位）", "无上限". */
export function amountShown(
	a: AmountLike,
	intl: string,
	code = intl.startsWith('zh') ? 'zh' : 'en'
) {
	const w = WORDS[code] ?? WORDS.en;
	if (a.unlimited) return w.unlimited;
	const exact = a.value ?? a.text ?? '';
	let s: string;
	if (a.raw) s = w.raw(/^\d+$/.test(exact) ? BigInt(exact).toLocaleString(intl) : exact);
	else if (a.near) s = w.near(readable(a.near, intl).text);
	else s = readable(exact, intl).full;
	if (a.at_least) s = w.atLeast(s);
	else if (a.at_most) s = w.atMost(s);
	if (a.increase) s = w.increase(s);
	return s;
}
