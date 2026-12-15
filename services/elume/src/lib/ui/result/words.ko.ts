/**
 * 요약 카드의 고정된 말, 한국어(`words.ts`가 연결해요). 한국어 작성자의 파일(docs/locales.md).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_KO = {
	what: '{@who|signer:서명하는 내용|observer:이 트랜잭션이 요청한 내용}',
	now: '{@who|signer:시뮬레이션|observer:재실행}',
	later: '이후',
	grade: { fact: '사실', simulation: '시뮬레이션', claim: '주장', interpretation: '추정' },
	offChain: '서명만으로는 체인에 아무것도 바뀌지 않아요',
	ai: 'AI 설명',
	aiUnbacked: '대조할 실행 결과가 없음',
	aiRunning: '설명하는 중…',
	aiRunningFor: '설명하는 중… {s}초',
	aiEnglish: '원문(영어)',
	aiUnverified: '이번에는 검토를 통과한 설명이 없어요. 포인트는 차감되지 않았어요.',
	aiNothingToAdd:
		'카드와 단계에 이미 다 나와 있어서 AI가 덧붙일 내용이 없어요. 포인트는 차감되지 않았어요.',
	aiNoCode:
		'이 요청은 컨트랙트를 호출하지 않아서 AI가 읽을 코드도, 덧붙일 내용도 없어요. 포인트는 차감되지 않았어요.',
	aiNoTopic:
		'카드와 단계에 이미 다 나와 있어서 AI가 덧붙일 내용이 없어요. 포인트는 차감되지 않았어요.',
	aiNoSource:
		'{contract} 컨트랙트의 소스 코드를 구할 수 없어서, AI가 확인할 코드가 없고 덧붙인 내용도 없어요. 포인트는 차감되지 않았어요.',
	aiPlain: '쉽게 말하면',
	aiFromSource: '소스 코드에서',
	aiSupplementNone: {
		no_source:
			'{contract} 컨트랙트의 소스 코드를 구할 수 없어서, 소스 코드에서 덧붙인 내용은 없어요.',
		nothing_new: 'AI가 소스 코드를 읽었지만 카드에 없는 내용은 찾지 못했어요.'
	},
	aiDisclaimer: 'AI가 쓴 설명이라 틀릴 수 있어요. 카드 내용을 기준으로 보세요.',
	aiBasis: '근거',
	aiBasisKind: { card: '카드', simulation: '시뮬레이션', source: '소스 코드' },
	aiBasisCall: '호출 {k}',
	aiBasisColon: ': ',
	aiBasisFoot: '{model} 모델이 썼고, 다른 모델 하나와 규칙 세트가 문장마다 검토했어요.',
	aiAgain: '{free|true:다시 설명하기|false:다시 설명하기 · {n}포인트}',
	aiAgainTitle:
		'다시 분석해서 이 설명을 새 설명으로 바꿔요. 새 설명이 만들어질 때만 포인트가 차감돼요.',
	aiExhausted:
		'오늘은 이 요청에 대한 설명을 만들지 못했어요. 내일 다시 시도할 수 있어요. 포인트는 차감되지 않았어요.',
	aiConflict: 'AI가 소스 코드에서 읽은 내용이 카드의 해석과 달라요.',
	aiConflictCard: '위 문장은 AI가 소스 코드를 읽은 내용이에요. 카드의 해석은 다음과 같아요:',
	aiNothingNew:
		'AI가 읽었지만 카드와 단계 외에 덧붙일 내용을 찾지 못했어요. 포인트는 차감되지 않았어요.',
	aiRejected:
		'모델이 쓴 내용이 검토를 통과하지 못해서 표시하지 않아요. 포인트는 차감되지 않았어요.',
	aiNoService: '이번에는 AI 서비스가 응답하지 않아서 설명이 없어요. 포인트는 차감되지 않았어요.',
	aiRefused: '지금은 AI 서비스가 요청을 거절해서 설명이 없어요. 포인트는 차감되지 않았어요.',
	aiBroken: 'AI 설명을 표시할 수 없어요. 보고서에는 영향이 없어요.',
	explainLink: '쉽게 설명하기',
	notHappening: '요청이 하려는 일이지만, 이번 시뮬레이션에서는 일어나지 않아요',
	same: '성공, 위와 같음',
	recorded: '기록본',
	example: '예시',
	chainTag: { chosen: '직접 선택', link: '링크에서 지정', recorded: '기록본' },
	changeNetwork: '네트워크 바꾸기',
	chainClaim: '네트워크 이름은 체인 디렉터리의 주장이에요'
} satisfies OverviewTemplates;
