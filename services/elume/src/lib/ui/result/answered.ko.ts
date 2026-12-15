/**
 * 형식이 정해진 사실로 답하는 일반 항목의 한국어. 한국어 작성자의 파일(docs/locales.md).
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_KO = {
	plainTransfer: {
		noCode:
			'호출 데이터가 없어서 지정된 함수도 없어요. 받는 주소는 읽은 블록 기준으로 코드가 없는 일반 계정이라, 받을 때 실행되는 코드가 없어요.',
		contract:
			'호출 데이터가 없어서 지정된 함수도 없어요. 받는 주소는 컨트랙트라서, 받을 때 그 컨트랙트의 receive 또는 fallback 코드가 그대로 실행돼요. 그 코드는 확인하지 않았어요.',
		unknown:
			'호출 데이터가 없어서 지정된 함수도 없어요. 받는 주소가 컨트랙트라면 받을 때 receive 또는 fallback 코드가 그대로 실행돼요. 이 부분은 확인하지 않았어요.'
	}
} satisfies AnsweredText;
