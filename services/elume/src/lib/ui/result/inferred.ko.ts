/**
 * 금액으로 읽은 인자(①단계와 카드)의 한국어: 최소 단위로 나타낸 금액과 그렇게 읽은 이유.
 * 한국어 작성자의 파일(docs/locales.md).
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_KO = {
	raw: '{at|true:{token} 토큰 |false:}{n}, 소수 자릿수는 확인되지 않음',
	because: {
		out: '이번 실행에서 그 토큰이 정확히 이 수량만큼 {@who|signer:내 계정에서|observer:보낸 사람 계정에서} 나갔어요',
		in: '이번 실행에서 그 토큰이 정확히 이 수량만큼 {@who|signer:내 계정으로|observer:보낸 사람 계정으로} 들어왔어요',
		least: '이번 실행에서 받은 수량과 대조해 읽었어요(최소 수령액 인자)'
	}
} satisfies InferredText;
