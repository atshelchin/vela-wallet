/**
 * Русские слова общих форматтеров (`gist-amount.ts`, `integer.ts`): уточнения к сумме и длина
 * длинного целого числа, как шаблоны (`#lib/locale/text/template.ts`). Сумма — число и символ,
 * без склонения и без сокращений (тыс., млн): «не менее 1000 USDT», «около 0,5 ETH».
 * «Не менее» и «не более» никогда не меняются местами; «без ограничения суммы» — о сумме, не о
 * сроке.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_RU = {
	amount: {
		unlimited: 'без ограничения суммы',
		raw: '{n} (в минимальных единицах)',
		near: 'около {n}',
		atLeast: 'не менее {n}',
		atMost: 'не более {n}',
		increase: 'на {n} больше'
	},
	// The count arrives as a string (no plural category): the label form needs none.
	longInteger: '{ty} · {n} {n|one:цифра|few:цифры|many:цифр|other:цифры}'
} satisfies FormatWords;
