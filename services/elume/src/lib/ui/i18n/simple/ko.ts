/**
 * 간단히 보기의 한국어: 그림 주변의 짧은 말, 네트워크 선택, 오류 화면, 도구.
 * 문장 자체는 코어의 브리프(src/lib/brief/words.ko.ts)에서 만들어져요.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleKo: SimpleMessages = {
	code: 'ko',
	mode: { label: '보기', simple: '간단히', pro: '자세히' },
	native: (s) => (s ? `${s}(이 체인의 네이티브 코인)` : '네이티브 코인'),
	nativeAlone: '네이티브 코인',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => sayIn('ko', '항목 {n}개', { n }),
	tokenPending: '토큰(이름을 읽는 중)',
	kindPlain: {
		Transaction: '트랜잭션',
		'Typed data (EIP-712)': '서명할 메시지',
		'Message (personal_sign)': '서명할 메시지',
		'Raw signature (eth_sign)': '서명할 메시지',
		'ERC-4337 user operation': '스마트 계정 작업',
		'Batch of calls (EIP-5792)': '일괄 호출',
		'EIP-7702 authorization': 'EIP-7702 위임 서명'
	},
	backToSimple: '간단히 보기로 돌아가기',
	safeLater: {
		revoke: '서명만으로는 아무것도 바뀌지 않아요. Safe가 실행하면 그때 승인이 철회돼요.',
		grant: '서명만으로는 아무것도 바뀌지 않아요. Safe가 실행하면 그때부터 승인이 유효해요.',
		control: '서명만으로는 아무것도 바뀌지 않아요. Safe가 실행하면 그때 제어권이 넘어가요.',
		moves: '서명만으로는 아무것도 바뀌지 않아요. Safe가 실행하면 그때 자산이 옮겨져요.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`이 서명은 만료됐어요${d ? `(기한: ${d})` : ''}. 현재 체인 상태에서는 더 이상 쓸 수 없어요.`,
		nonceUsed: '이 서명의 논스는 이미 사용됐어요. 현재 체인 상태에서는 더 이상 쓸 수 없어요.',
		// The core's reason is technical: it is said in "worth watching", in plain words.
		notYet: (why) =>
			why ? `이 서명은 아직 효력이 없어요. 이유: ${why}.` : '이 서명은 아직 효력이 없어요.',
		ignored: () => '네트워크가 이 위임을 무시해서 효력이 생기지 않아요(이유는 아래에 있어요).',
		reasons: {
			NoApprovalToPermit2: '서명자가 이 토큰에서 Permit2를 승인하지 않았어요',
			NoApprovalToConduit: '내놓는 자산이 Seaport(또는 그 conduit)에 승인되어 있지 않아요',
			NotOwner: '이 항목의 소유자가 서명자가 아니에요',
			EarlierNonce: '논스가 더 앞선 서명이 아직 쓰이지 않았어요'
		},
		was: ' 서명 내용: ',
		ifEffective: ' 효력이 생기면: ',
		caption: {
			Expired: '만료됨: 더 이상 쓸 수 없음',
			NonceUsed: '논스 사용됨: 더 이상 쓸 수 없음',
			NotYetEffective: '아직 효력 없음',
			Ignored: '네트워크가 무시함'
		}
	},
	skipped: (w) =>
		({
			simulated: '이번에는 시뮬레이션을 실행하지 않았어요(이유는 ‘자세히’ 보기에 있어요).',
			read: '이번에는 체인에서 아무것도 읽지 않았어요(이유는 ‘자세히’ 보기에 있어요).',
			checked: '이번에는 컨트랙트를 확인하지 않았어요(이유는 ‘자세히’ 보기에 있어요).',
			rendered: '이번에는 지갑용 표시 정의 파일을 쓰지 않았어요(이유는 ‘자세히’ 보기에 있어요).'
		})[w],
	moreItems: (n) => `이 요청에 항목 ${n}개가 더 있어요`,
	fewer: '접기',
	watch: '눈여겨볼 점',
	moreArgs: (n) => `인자 ${n}개 더 보기`,
	watchMore: (n) => `${n}개 더 보기`,
	means: '무슨 뜻인가요',
	unsure: (n) => `Elume에서 확인하지 못한 점 ${n}개`,
	checking: '아직 확인하는 중이에요. 결과가 바뀔 수 있어요.',
	howKnown: '어떻게 알 수 있나요?',
	failsCaption: '일어나지 않음',
	unglossedUnknown: (n) => `그중 ${n}개는 아직 쉬운 설명이 없어요. ‘자세히’ 보기에서 볼 수 있어요`,
	signingMovesNothing: '서명만으로는 자산이 움직이지 않음',
	noBrief: '이 기록에는 쉬운 설명이 없어요. 기록할 때 코어가 아직 제공하지 않았어요.',
	unglossed: (n) => `쉬운 설명이 아직 없는 항목 ${n}개가 더 있어요`,
	raw: {
		raw: '원본 요청',
		reading: 'Elume의 분석',
		label: '표시',
		formatted: '붙여 넣은 그대로, 읽기 쉽게 정리',
		expand: '펼치기',
		collapse: '접기',
		copy: '요청 복사',
		typed: '구조화 데이터(펼침)',
		typedNote:
			'같은 메시지를 읽기 쉽게 들여쓰기만 다시 했어요. params 안의 구조화 데이터 텍스트를 파싱해서 다시 출력한 거예요.',
		copyTyped: '구조화 데이터 복사'
	},
	legend: {
		solid: '실선: 트랜잭션이 블록에 포함될 때 일어남',
		dashed: '점선: 나중에 일어날 수 있음'
	},
	flow: {
		label: '누가 무엇을 받나요',
		you: '나',
		yourAccount: '내 계정',
		yourAsset: (s) => `내 ${s}`,
		ownedAsset: (o, s) => `${o}의 ${s}`,
		someone: '다른 주소',
		anyone: '체결하는 쪽(누구나)',
		newContract: '새 컨트랙트',
		canUse: '옮길 수 있음',
		unlimited: '무제한',
		upTo: (a) => `최대 ${a}`,
		forever: '만료 없음',
		until: (d) => `${d}까지`,
		once: '1회',
		control: '제어권',
		signIn: '로그인',
		signature: '서명',
		call: '호출',
		deploy: '배포',
		revoke: '승인 철회',
		about: '약',
		atLeast: '최소',
		nothingMoves: '서명할 때 내 지갑에서 나가는 자산은 없어요.',
		nothingMovesAccount: '실행될 때 그 계정에서 나가는 자산은 없어요.',
		hookBefore: '체결 전',
		hookAfter: '체결 후',
		runsCode: '계정 안에서 그 코드를 실행',
		items: (n, k) => (k ? `항목 ${n}개(컬렉션 ${k}개)` : `항목 ${n}개`),
		knownCaption: {
			listed: '기록과 같은 코드',
			differs: '기록과 다른 코드',
			source: '소스 코드에 적힌 이름',
			unnamed: 'Elume에서 알지 못하는 주소'
		}
	},
	network: {
		ask: '이 요청에는 네트워크가 지정되어 있지 않아요. 시뮬레이션할 네트워크를 골라 주세요',
		anyChain:
			'이 위임 서명의 체인 ID는 0이에요. 계정 논스가 맞는 모든 네트워크에서 유효해요. 시뮬레이션할 네트워크를 골라 주세요',
		more: '더 보기',
		fewer: '접기',
		other: '기타',
		chainId: '체인 ID',
		rpc: 'RPC URL(선택)',
		run: '시뮬레이션하기',
		last: (name) => `최근 사용: ${name}`,
		useLast: (name) => `${name} 네트워크에서 시뮬레이션하기`,
		change: '변경',
		chosen: (name) => `직접 선택한 네트워크: ${name}`,
		linked: (name) => `연 링크에서 지정한 네트워크: ${name}`,
		recorded: (name) => `기록된 네트워크: ${name}`,
		badChain: '체인 ID는 숫자예요',
		search: '네트워크 이름이나 체인 ID로 찾기',
		noMatch: '그런 이름의 네트워크가 없어요. 아래에 체인 ID를 입력해 주세요',
		notListed:
			'목록에 없나요? 네트워크의 체인 ID를 입력해 주세요(지갑의 네트워크 설정에서 확인할 수 있어요).',
		loading:
			'전체 네트워크 목록을 불러오는 중이에요. Elume에서 직접 지원하는 네트워크는 지금도 찾을 수 있어요.',
		unreachable:
			'전체 네트워크 목록을 불러오지 못해서, Elume에서 직접 지원하는 네트워크만 찾아요. 다른 네트워크는 아래에 체인 ID를 입력해 주세요.',
		closest: '이름이 정확히 같은 네트워크는 없어요. 가장 비슷한 네트워크:',
		testnet: '테스트넷',
		notRuled: (name) =>
			`Elume에는 ${name} 네트워크 전용 규칙이 없어요. 그래서 이더리움의 현재 규칙으로 시뮬레이션하고, 그 사실을 함께 밝혀요.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: '요청이 중간에 잘렸거나 손상됐어요',
				body: '지갑에서 복사한 요청처럼 시작하지만 끝까지 읽을 수 없어요. 처음부터 끝까지 다시 복사해 주세요.',
				whole: true
			},
			'Not a request': {
				title: '요청이 아니에요',
				body: 'Elume에서 읽는 것은 지갑에서 복사한 트랜잭션이나 서명 요청 하나(JSON 데이터)예요.',
				whole: true
			},
			'Not a signature request': {
				title: '이 메서드는 서명을 요청하지 않아요',
				body: '서명도 전송도 요청하지 않는 메서드예요. Elume에서 읽는 것은 트랜잭션, 구조화 데이터 서명, 메시지, 유저 오퍼레이션이에요.'
			},
			'Malformed parameters': {
				title: '요청의 params를 쓸 수 없어요',
				body: '메서드는 알아봤지만, params가 빠져 있거나 형식이 맞지 않아요.'
			},
			'Not a request Elume reads': {
				title: 'Elume에서 알아볼 수 없는 객체예요',
				body: '"method"가 없고, 트랜잭션, 일괄 호출(wallet_sendCalls), EIP-712 구조화 데이터, 유저 오퍼레이션, Safe 트랜잭션 내보내기 파일 중 어느 것과도 맞지 않아요.',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: '이 일괄 호출을 읽을 수 없어요',
				body: '지갑의 일괄 호출(wallet_sendCalls)처럼 보이지만, 일부가 잘못되어 있어요.',
				whole: true
			},
			'More than one way to read it': {
				title: '이 객체는 여러 방식으로 읽을 수 있어요',
				body: '어떤 종류의 요청인지 적혀 있지 않고 여러 형식에 들어맞아서, 짐작해서 읽지 않아요. "method"를 포함한 요청 전체를 붙여 넣어 주세요.'
			},
			'Calldata only': {
				title: '호출 데이터만 있어요',
				body: '보낼 대상 컨트랙트가 빠져 있어요. 그 주소를 추가하면 트랜잭션으로 읽고, 서명자 주소까지 추가하면 시뮬레이션도 할 수 있어요.',
				whole: true
			},
			'A raw transaction': {
				title: '서명된 원시 트랜잭션이에요',
				body: '서명된 원시 트랜잭션은 아직 읽을 수 없어요. 대신 지갑에서 복사한 트랜잭션 데이터(JSON)를 붙여 넣어 주세요.'
			}
		},
		original: '자세한 내용(Elume의 설명)',
		to: '보낼 대상(컨트랙트 주소)',
		from: '서명자(선택, 시뮬레이션용)',
		wrap: '트랜잭션으로 읽기',
		badAddress: '주소는 0x와 16진수 40자리예요',
		example: '예시 보기',
		selector: (s) => `맨 앞 4바이트는 호출할 함수를 가리키는 함수 셀렉터예요: ${s}`,
		arg: (n) => `인자 ${n}`,
		decoded: (sig, from) =>
			`${from}에 따르면 ${sig} 함수로 읽혀요(보낼 대상 컨트랙트를 몰라서 실제로 무엇을 하는지는 알 수 없어요):`,
		standing: {
			Reproduced: '여기서 재현한 컨트랙트 소스 코드',
			Channel: '공개된 컨트랙트 인터페이스',
			Database: '함수 시그니처 데이터베이스(같은 번호가 다른 함수를 가리킬 수도 있어요)',
			ListedCode: 'Elume에 등록된 프로토콜 코드'
		},
		notRequest: {
			address: {
				title: '요청이 아니라 주소예요',
				body: '주소만으로는 서명할 내용이 없어서, 여기서 읽을 것이 없어요.'
			},
			key: {
				title: '개인 키처럼 보여요',
				body: '0x 없이 16진수 64자리로, 개인 키가 표시되는 형태예요. 개인 키라면 여기를 포함해 어디에도 붙여 넣지 마세요. 개인 키를 가진 사람은 그 계정을 제어할 수 있어요. Elume에서는 개인 키를 요구하지 않으며, 이 내용도 어디에도 보내지 않았어요.',
				lookup: '트랜잭션 해시로 조회하기'
			},
			oddHex: {
				title: '16진수가 중간에 잘렸어요',
				body: '16진수 자릿수가 홀수예요. 1바이트는 두 자리이므로 일부가 빠졌어요. 처음부터 끝까지 다시 복사해 주세요.'
			},
			text: {
				title: '지갑에서 복사한 요청이 아니라 텍스트예요',
				body: '사이트에서 이 텍스트를 메시지로 서명하라고 한다면, Elume에서 그 메시지로 읽을 수 있어요.',
				signer: '서명을 요청받은 계정(내 주소)',
				signerNamed:
					'텍스트에 이 주소가 적혀 있어요. 다른 계정으로 서명을 요청받았다면 바꿔 주세요.',
				inspect: '서명할 메시지로 분석하기',
				developers:
					'개발자 참고: JSON, 16진수, 트랜잭션 해시, 블록 탐색기 링크 중 어느 것도 아니에요.'
			},
			reads:
				'Elume에서 읽을 수 있는 것은 지갑에서 복사한 요청, 트랜잭션 해시(0x와 16진수 64자리), 블록 탐색기의 트랜잭션 링크예요.'
		}
	},
	glossary: { close: '닫기', terms: '이 화면의 용어:' },
	copyJson: '보고서 JSON 복사',
	block: (n) => `블록 ${n} 이후의 상태`,
	blockBefore: (b, i, p) =>
		i === 0
			? `블록 ${b}의 첫 트랜잭션 직전 상태${p ? `(부모 블록 ${p})` : ''}`
			: `블록 ${b}의 ${i + 1}번째 트랜잭션(인덱스 ${i}) 직전 상태${p ? `(부모 블록 ${p})` : ''}`,
	jsonCopied: '복사했어요',
	jsonWhat: '보고서 JSON'
};
