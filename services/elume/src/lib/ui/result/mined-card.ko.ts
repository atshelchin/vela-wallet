/**
 * 블록에 포함된 트랜잭션 카드의 말, 한국어(`mined-card.ts`가 연결해요). `{status}`는 문장 가운데에
 * 들어가는 상태 단어예요(한글에는 대소문자가 없어서 기본형과 같아요). 한국어 작성자의 파일.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_KO = {
	status: {
		Succeeded: '성공',
		Failed: '실패',
		Pending: '아직 블록에 포함되지 않음',
		NotRead: '영수증을 읽지 못함'
	},
	fee: '네트워크 수수료 {fee}',
	moment: {
		before: '블록에 포함되기 직전 상태 기준',
		blockStart: '블록 {block} 시작 시점 상태 기준(앞선 트랜잭션 {n}건 미반영)',
		unread: '블록에 포함되기 직전 상태를 읽지 못함',
		now: '최신 상태 기준(블록 {block})'
	},
	preface:
		'이미 블록 {block}에 포함됐어요(결과: {status}). 논스({nonce})를 이미 썼기 때문에 그대로 다시 보낼 수 없고, 같은 호출을 다시 하면 실패할 수 있어요.',
	rerun: {
		matches: '온체인 결과와 일치',
		matchesGasNotCompared: '온체인 결과와 같음(가스는 비교하지 않음)',
		notReproduced:
			'재실행으로 온체인 결과를 재현하지 못했어요. 위의 변화는 재실행의 결과이고, 실제로 일어난 일과 다를 수 있어요',
		gasDiffers:
			'가스가 온체인 값과 달라요: 여기서는 {run}, 온체인에서는 {chain}. 재실행 결과가 정확하지 않아요',
		blockStart:
			'블록에 포함되기 직전 상태에서 실행하지 않았어요. 결과가 온체인 결과와 다를 수 있어요',
		notCompared: '온체인 결과와 비교하지 못함',
		original: '원래 트랜잭션의 온체인 결과: {status}'
	},
	receiptDetails: '영수증 상세'
} satisfies MinedCardTemplates;
