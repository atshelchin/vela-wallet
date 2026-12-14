/**
 * 共用格式化（`gist-amount.ts`、`integer.ts`）的繁體中文（台灣）：數量的限定詞、長整數的位數。
 * 至少／最多不可對調；數字一律完整寫出，不用萬、億。
 */
import type { FormatWords } from './words.ts';

export const FORMAT_ZH_TW = {
	amount: {
		unlimited: '無上限',
		raw: '{n}（原始單位）',
		near: '約{n}',
		atLeast: '至少{n}',
		atMost: '最多{n}',
		increase: '增加{n}'
	},
	longInteger: '{ty} · {n}位數'
} satisfies FormatWords;
