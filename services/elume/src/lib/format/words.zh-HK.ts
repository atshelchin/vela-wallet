/**
 * 共用格式化（`gist-amount.ts`、`integer.ts`）的繁體中文（香港）：數額的限定詞、長整數的位數。只由香港繁體中文的作者編輯。
 */
import type { FormatWords } from './words.ts';

export const FORMAT_ZH_HK = {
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
