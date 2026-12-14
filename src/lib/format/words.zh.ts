/**
 * 共享格式化（`gist-amount.ts`、`integer.ts`）的中文：数量的限定词、长整数的位数。只由简体中文的作者编辑。
 */
import type { FormatWords } from './words.ts';

export const FORMAT_ZH = {
	amount: {
		unlimited: '无上限',
		raw: '{n}（原始单位）',
		near: '约 {n}',
		atLeast: '至少 {n}',
		atMost: '最多 {n}',
		increase: '增加 {n}'
	},
	longInteger: '{ty} · {n} 位数'
} satisfies FormatWords;
