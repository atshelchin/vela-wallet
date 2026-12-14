/**
 * 공통 포매터(`gist-amount.ts`, `integer.ts`)의 한국어: 금액에 붙는 한정어와 긴 정수의 자릿수.
 * 금액은 숫자와 기호 그대로 둬요(만/억으로 바꾸지 않아요). 「이상」(≥)과 「최대」(≤)는 서로 바꾸지 않고,
 * ≥는 「최소」가 아니라 「이상」으로 써요(원래 단위 금액 「(최소 단위)」와 한 구절에 겹치지 않게),
 * 「무제한」은 금액에 상한이 없다는 뜻이지 기간 이야기가 아니에요.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_KO = {
	amount: {
		unlimited: '무제한',
		raw: '{n}(최소 단위)',
		near: '약 {n}',
		atLeast: '{n} 이상',
		atMost: '최대 {n}',
		increase: '추가 {n}'
	},
	longInteger: '{ty} · {n}자리'
} satisfies FormatWords;
