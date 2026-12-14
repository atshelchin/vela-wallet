/**
 * English words of the shared formatters (`gist-amount.ts`, `integer.ts`): an amount's
 * qualifiers and a long integer's length, as templates (`#lib/locale/text/template.ts`).
 */
import type { FormatWords } from './words.ts';

export const FORMAT_EN = {
	amount: {
		unlimited: 'unlimited',
		raw: '{n} (raw units)',
		near: 'about {n}',
		atLeast: 'at least {n}',
		atMost: 'at most {n}',
		increase: '{n} more'
	},
	longInteger: '{ty} · {n} digits'
} satisfies FormatWords;
