/**
 * 카드의 말, 한국어(`card.ts`가 연결해요). 한국어 작성자의 파일(docs/locales.md).
 *
 * `change.*`는 주어(「Safe의 소유자」 같은 `whose`) 바로 뒤에 붙고, 값(주소 칩 또는 숫자)은 콜론 뒤나
 * 화살표 사이에 와요: 값 바로 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않아요. `delegationStays`,
 * `signerDelegated`는 주소 칩 앞뒤로 나뉜 문장이라, 칩을 콜론 뒤 마지막에 두고 뒷부분은 비워 둬요.
 */
import type { CardTemplates } from './card.ts';

export const CARD_KO = {
	titleAs: {
		RunCodeAs: '{safe|true:Safe 계정으로 코드 실행|false:그 계정으로 코드 실행}',
		CallAs: '{safe|true:Safe 계정으로 호출|false:그 계정으로 호출}'
	},
	payments: '지급 {n}건',
	total: '합계',
	gives: '{some|true:내주는 항목 {n}개:|false:내주는 것:}',
	gets: '받는 것',
	moreGroups: '{tokens|true:+{n}개|false:+컬렉션 {n}개}',
	details: '내역',
	less: '접기',
	whose:
		'{whose|safe:Safe의 {slot}|you:{@who|signer:내 계정의 {slot}|observer:보낸 사람 계정의 {slot}}|other:{short}의 {slot}}',
	byEvent: '컨트랙트가 내보낸 이벤트 기준: ',
	agrees: '위 ‘내용’과 같음',
	agreesLead: '{@who|signer:시뮬레이션|observer:재실행} 결과는 첫 줄의 내용과 같음',
	deadlinePassed: '이미 지난 시각',
	signInNoExpiry: '메시지에 만료 시각이 적혀 있지 않음: 메시지 안에 이 로그인을 끝내는 내용이 없음',
	otherLoses: '재실행에서 {account} 계정이 잃는 것:',
	notExecuted: '확인되지 않음: 이 호출은 실행되지 않았어요(②단계 참고)',
	cannotSend:
		'지금 상태로는 노드가 실행하기 전에 이 트랜잭션을 거부해요. 보낼 수 없고, 수수료도 들지 않아요.',
	walletAmount: '금액',
	walletToken: '토큰 컨트랙트',
	messageFrame: '서명할 메시지, 요청에 적힌 그대로(Elume의 말이 아님):',
	hiddenChars:
		'이 메시지에는 숨은 문자나 글자 방향을 바꾸는 문자가 있어요. 아래에 \\u… 이스케이프로 표시했어요.',
	signInDomain:
		'사이트 이름은 메시지에 적힌 것일 뿐이에요. 어느 사이트가 요청하는지 Elume에서는 볼 수 없어요(지갑에서는 볼 수 있어요)',
	failsReason: '실패: 컨트랙트가 밝힌 사유',
	argCount: '인자 {n}개 ›',
	// 주어 바로 뒤에 붙어요: 「Safe의 소유자 추가: 0x…」「Safe의 관리자 변경: 0x… → 0x…」.
	change: {
		add: ' 추가: {value}',
		remove: ' 제거: {value}',
		grant: ' 부여 대상: {value}',
		revoke: ' 회수 대상: {value}',
		change: {
			both: ' 변경: {before} → {after}',
			after: ' 변경: 새 값 {after}',
			before: ' 변경: 이전 값 {before}',
			none: ' 변경'
		},
		transfer: {
			both: ' 넘어감: {before} → {after}',
			after: ' 넘어감: {after}에게',
			before: ' 넘어감: 더 이상 {before}에게 있지 않음',
			none: ' 변경'
		}
	},
	delegate: '위임 대상',
	moreTokens: '외 토큰 {n}개',
	moreMembers: '외 {n}개',
	balanceUnread: '{token} 토큰 잔액을 읽지 못함',
	notObserved: '이번 실행에서 보이지 않음',
	observed: '이번 실행에서는 {amount}',
	firstSeen: '블록 {n}개 전에 처음 나타남 · 생성 기록을 찾지 못함',
	title: {
		AuthorizeTransfer: '전송 서명',
		CancelAuthorization: '전송 서명 취소',
		SignForContract: '컨트랙트용 서명',
		ApproveSafeMessage: 'Safe 메시지 동의',
		AllowUnlimited: '승인',
		AllowUpTo: '승인',
		AllowAll: '전체 승인',
		AllowOnce: '1회 승인',
		AllowMany: '승인',
		AllowManyUnlimited: '승인',
		Revoke: '승인 철회',
		SendAsset: '보내기',
		SendMany: '보내기',
		ReceiveAsset: '받기',
		Swap: '스왑',
		Order: '주문',
		OrderMany: '주문',
		HandControl: '제어권 넘기기',
		NameDelegate: '대리인 지정',
		DelegateAccount: '계정 위임',
		RunCodeAs: '{@who|signer:내 계정으로 코드 실행|observer:보낸 사람 계정으로 코드 실행}',
		CallAs: '{@who|signer:내 계정으로 호출|observer:보낸 사람 계정으로 호출}',
		CallFunction: '컨트랙트 호출',
		CallUnknown: '컨트랙트 호출',
		Deploy: '컨트랙트 배포',
		SignIn: '로그인',
		SignMessage: '메시지 서명',
		SignRawHash: '원시 해시 서명',
		Hook: '훅',
		Unclear: '분류되지 않음',
		DescribedCall: '컨트랙트 호출'
	},
	unlimited: '무제한',
	labels: {
		content: '내용',
		party: '상대방',
		sim: '{@who|signer:시뮬레이션|observer:재실행}',
		later: '이후'
	},
	role: {
		Spender: '승인 대상',
		Operator: '오퍼레이터',
		Recipient: '받는 사람',
		Via: '경유',
		Site: '사이트',
		contract: '컨트랙트',
		to: '대상'
	},
	sender: { signer: '{@who|signer:서명자|observer:보낸 사람}', smartAccount: '스마트 계정' },
	noSender: {
		signer:
			'{@who|signer:요청에 서명자가 적혀 있지 않음|observer:요청에 보낸 사람이 적혀 있지 않음}',
		smartAccount: '요청에 스마트 계정이 적혀 있지 않음'
	},
	unknownCall: '식별되지 않은 함수',
	identifying: '식별하는 중…',
	call: '{fn} 호출',
	batchTitle: '호출 {n}건, 이 순서대로 실행',
	callN: '호출 {n}',
	you: '{@who|signer:내 계정|observer:보낸 사람 계정}',
	expired: '만료됨({time})',
	neverExpires: '만료 없음',
	until: '{time}까지',
	// 칩(위임 대상 주소)은 마지막 콜론 뒤에 와요.
	delegationStays: [
		'호출은 실패하지만 위임은 그대로 적용돼요. 이후 이 계정은 위임 대상의 코드를 실행해요. 위임 대상:',
		'',
		'호출은 실패하지만 위임은 그대로 적용돼요. 이후 이 계정은 위임 대상 주소의 코드를 실행해요'
	],
	callPlain: '호출',
	authored: '표시 정의 파일 작성자가 쓴 원문',
	callAccount: '{named|true:스마트 계정의 {fn} 호출|false:스마트 계정 호출}',
	claimMark: '자체 표기',
	claimTitle: '토큰이 스스로 밝힌 심볼(symbol()) · 목록에서 온 표기가 아님',
	claimSay:
		'자체 표기: 토큰 컨트랙트가 이 심볼을 스스로 밝혔어요(symbol()). 조회한 목록 어디에도 이 주소가 없어요. 어떤 컨트랙트든 스스로 이렇게 이름 붙일 수 있어요.',
	implementationPoint:
		'실행되면 {account} 계정의 구현 컨트랙트가 {implementation} 주소로 바뀌어요. 이후 그 코드가 이 계정으로서 실행되며, 계정과 계정에 있는 자산 전부를 제어해요.',
	// 칩(위임 대상)은 콜론 뒤에 와요.
	signerDelegated: [
		'{@who|signer:내 계정이 지금 실행하는 코드(EIP-7702 위임):|observer:보낸 사람 계정이 지금 실행하는 코드(EIP-7702 위임):}',
		''
	],
	failFee:
		'{@who|signer:그래도 보내면 실패하고, 네트워크 수수료는 그대로 나가요|observer:이 호출로 새 트랜잭션을 보내면 실패하고, 네트워크 수수료는 그대로 나가요}',
	lowBitsYou:
		'{@who|signer:내 계정(이 숫자의 마지막 20바이트가 내 주소)|observer:보낸 사람 계정(이 숫자의 마지막 20바이트가 보낸 사람 주소)}',
	amountPending: '금액 미정: 어떤 토큰인지는 네트워크에 따라 달라요',
	refusedUndetermined:
		'확인되지 않음: 이번 실행에서 이 요청이 거부됐고, 거부된 뒤에 실행된 부분은 결과로 보지 않아요',
	precompile:
		'{address} 주소는 프리컴파일({name})이에요. 이 주소에서는 내장 코드가 실행되고, 다른 코드는 앞으로도 배포할 수 없어요',
	// 주소 칩 바로 뒤에 붙어요(콜론은 칩에 붙어요).
	laterNoCodeAt:
		': 읽은 블록 기준으로 이 체인에 코드가 없어요. 코드가 없는 계정이라도 누군가 그 개인 키를 갖고 있으면 이 승인을 쓸 수 있고, 나중에 이 주소에 코드가 배포될 수도 있어요',
	unresolved: '단위 확인되지 않음 · 원시 값 {raw}',
	fieldWarning:
		'{kind|Other:표시 정의 파일의 메모: {code}|UnknownAddress:주소의 이름을 확인하지 못함|UnknownToken:토큰을 식별하지 못함|UnknownChain:체인을 식별하지 못함|UnknownEncoding:인코딩을 식별하지 못함|UnknownNftCollection:NFT 컬렉션을 식별하지 못함|UnknownBlock:블록을 식별하지 못함|other:{raw}}',
	laterNoCode:
		'이 승인에 적힌 주소 중 하나는 읽은 블록 기준으로 이 체인에 코드가 없어요. 코드가 없는 계정이라도 누군가 그 개인 키를 갖고 있으면 이 승인을 쓸 수 있고, 나중에 그 주소에 코드가 배포될 수도 있어요',
	cleaning: {
		removed: '숨김 문자 또는 방향을 바꾸는 문자 제거: {chars}',
		cut: '원래 {n}자에서 잘림',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;
