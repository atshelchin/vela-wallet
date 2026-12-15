/**
 * 共通フォーマッタ（`gist-amount.ts`、`integer.ts`）の日本語：金額に付く限定語と、長い整数の桁数。
 * 金額は数値と記号のまま（万・億で書き換えない）。「以上」と「最大」は入れ替えず、「無制限」は
 * 金額に上限がないことで、期限の話ではありません。
 */
import type { FormatWords } from './words.ts';

export const FORMAT_JA = {
	amount: {
		unlimited: '無制限',
		raw: '{n}（最小単位）',
		near: '約{n}',
		atLeast: '{n}以上',
		atMost: '最大{n}',
		increase: 'さらに{n}'
	},
	longInteger: '{ty}・{n}桁'
} satisfies FormatWords;
