/**
 * 블록에 포함된 트랜잭션에 대한 페이지 자체의 말, 한국어. 한국어 작성자의 파일.
 */
import type { MinedWords } from './mined.ts';

export const MINED_KO = {
	onChain: '온체인',
	moment: '시점',
	before: '블록에 포함되기 직전',
	now: '지금 보낸다면',
	switchLabel: '재실행이 읽는 시점',
	lookup: '해시로 조회한 트랜잭션',
	choose: '조회할 네트워크 선택',
	switchExplain:
		'Elume에서 이 트랜잭션을 다시 실행해 설명해요. ‘블록에 포함되기 직전’은 그때의 체인 상태에서 재현하고, ‘지금 보낸다면’은 오늘의 체인 상태에서 시도해요.',
	nextStep:
		'이 계정이 지금도 허용하고 있는 승인을 보거나 승인을 철회하려면, 지갑의 승인 목록이나 블록 탐색기의 토큰 승인 페이지에서 이 주소를 찾아보세요.',
	recordedCase: 'Elume에 이 트랜잭션을 바탕으로 만든 사례가 기록돼 있어요.',
	openCase: '사례 열기'
} satisfies MinedWords;
