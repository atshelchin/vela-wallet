/** SignThis 패널의 문구, 한국어(구조는 en.ts 참고). */
import type { SignThisStrings } from './en.ts';

export const signthisKo = {
	title: 'SignThis 서명 요청',
	lede: 'Elume은 SignThis 서명 페이지의 코드를 그대로 써서, 서명 페이지와 같은 방식으로 이 브라우저에서 요청을 읽었어요.',
	method: {
		get: '기존 패스키로 서명해요',
		create: '새 패스키를 만들어요'
	},
	challenge: {
		label: 'Elume이 요청에서 계산한 챌린지',
		compare: '서명 페이지에 표시된 지문과 비교하세요. 둘은 같아야 해요.',
		equal: '요청자가 직접 계산한 챌린지(expect)와 같아요.',
		differs: '요청자가 직접 계산한 챌린지(expect)와 달라요. 요청자의 값은',
		differsMeans:
			'서명 페이지는 이 요청에 “mismatch”로 답하고 아무것도 서명하지 않아요. 아래는 레시피에 적힌 내용이에요.',
		how: 'SignThis의 코드가 여기서 요청으로 계산함',
		copy: '챌린지 복사',
		fingerprint: '지문',
		fingerprintSha256: '지문은 이 챌린지의 SHA-256 앞부분이에요.'
	},
	stopped: {
		malformed: '서명 페이지가 이 요청을 읽을 수 없어요. 답은 “malformed”예요.',
		unsupported: '서명 페이지가 이 요청을 지원하지 않아요. 답은 “unsupported”예요.',
		refused: '서명 페이지가 이 요청에 서명하지 않아요. 답은 “refused”예요.',
		reason: 'SignThis 코드가 밝힌 이유',
		rule: 'SignThis 자체의 규칙이며, SignThis 코드가 적용해요. 서명되는 것이 없으니 Elume이 비교할 챌린지도, 설명할 내용도 없어요.',
		why: {
			hash_of_signed_message:
				'0x19로 시작하는 데이터의 해시는 있는 그대로 보이도록 EIP-712 또는 EIP-191 단계로 써야 해요.',
			bad_operation: '실행의 operation 값이 0(call)도 1(delegatecall)도 아니에요.',
			delegatecall_target:
				'SignThis 목록(MultiSend, MultiSendCallOnly)에 없는 주소로의 delegatecall이에요. 계정을 그 주소의 코드에 넘기는 것과 같아요.',
			delegatecall_data:
				'data가 올바른 형식의 multiSend가 아닌 delegatecall이에요. 서명 페이지는 모든 항목을 읽을 수 있어야 해요.',
			delegatecall_in_batch: '배치 항목 자체가 delegatecall이에요.',
			no_expiry: 'validUntil이 0인 SafeOp예요. 서명이 영원히 유효하게 돼요.',
			too_large: '요청이 1 MiB를 넘어요. 서명 페이지가 읽을 수 있는 최대 크기예요.'
		} as Record<string, string>
	},
	rp: {
		label: '요청자가 예상하는 rpId',
		note: '이 값은 서명 페이지만 확인할 수 있어요. Elume은 확인하지 않아요.'
	},
	facts: {
		amount: '금액(토큰 단위)',
		noLimit: '(한도 없음)',
		tokenHow:
			'SignThis 코드가 서명되는 체인과 토큰 주소로, SignThis에 내장된 토큰 표를 써서 계산함(Elume의 토큰 목록이 아니에요. 아래 보고서는 Elume의 목록을 써요)',
		coinHow: '체인의 기본 코인 단위예요. 코인 이름은 SignThis에 내장된 표에서 왔어요',
		networkHow: 'SignThis에 내장된 네트워크 표가 서명되는 체인 ID로 붙인 이름'
	},
	differ: {
		says: (said: string, signed: string) => `요청자의 말: ${said}. 서명되는 내용: ${signed}.`,
		title: '서명되는 내용과 달라요',
		how: 'SignThis의 코드가 찾았어요. 분명한 차이만 짚을 뿐, 주장이 맞다고 말하지 않아요'
	},
	read: {
		title: '서명되는 내용',
		forAccount: (kind: string) => `이 계정을 위한 서명(형식: ${kind})`,
		chain: '체인',
		module: 'Safe 4337 모듈(검증 컨트랙트)',
		entryPoint: 'EntryPoint',
		multisig: '승인되는 트랜잭션의 멀티시그',
		calls: '계정이 실행하는 내용',
		message: '메시지',
		messageHex: '메시지의 바이트(출력 가능한 텍스트가 아님)',
		typed: (type: string) => `타입 데이터: ${type}`,
		text: '챌린지는 이 텍스트 자체이며, 그대로 서명돼요',
		values: 'SignThis가 이 레시피에서 구조를 알아보지 못했어요. 모든 값은 “모든 값”에 있어요.',
		send: (value: string) => `${value} wei 보내기`,
		to: '받는 주소',
		token: '토큰 컨트랙트',
		value: '금액(wei)',
		unread: (bytes: number) => `SignThis가 읽을 수 없는 데이터 ${bytes}바이트가 담긴 호출`,
		opaque: '불투명: 내용을 숨기고 있을 수 있음',
		batch: (n: number) => `호출 ${n}건의 배치`,
		delegate: (name: string) => `${name}에 delegatecall로 실행`,
		executes: '이 계정이 실행해요:',
		controls: '계정을 제어하는 주체가 바뀌어요',
		refund: '가스비를 환급해요(gasPrice가 0보다 큼)',
		fee: '최대 네트워크 수수료(wei)',
		feeNote:
			'서명된 가스 한도와 maxFeePerGas로 계산: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'paymaster가 지정돼 있어요(paymasterAndData가 비어 있지 않음). 수수료를 paymaster가 대신 낼 수 있어요.',
		validUntil: '유효 기한',
		validAfter: '유효 시작',
		deploys: (bytes: number) =>
			`initCode가 비어 있지 않아요(${bytes}바이트). 이 작업은 먼저 계정을 배포해요.`,
		byDelegatecall: 'delegatecall로',
		found: 'SignThis가 해시되는 값 안에서 찾았어요.',
		sender: '보내는 계정',
		entryPointVersion: (v: string) => `EntryPoint(v${v})`,
		creation: {
			title: '먼저 계정을 만들어요',
			factory: '팩토리',
			singleton: '구현(singleton)',
			owners: '소유자',
			threshold: '임계값',
			fallbackHandler: '폴백 핸들러',
			setup: '이어서 setup이 delegatecall로 실행해요:',
			payment: '생성 비용 지불'
		},
		claims: '요청자의 주장(서명되지 않음)',
		name: '새 패스키의 이름',
		all: (values: number, opaque: number) =>
			opaque === 0 ? `모든 값(${values}개)` : `모든 값(${values}개, 불투명 ${opaque}개)`
	},
	source: {
		signed: '서명됨',
		signedMeans: '서명되는 내용의 일부: 이름이나 값을 바꾸면 컨트랙트가 거부하는 서명이 돼요',
		page: '계산됨',
		pageMeans: 'SignThis 코드가 서명되는 바이트에서 계산했어요',
		requester: '요청자의 주장',
		requesterMeans: '요청자가 그렇게 말할 뿐이에요. 서명되지 않고, 확인할 수도 없어요'
	},
	derived: {
		title: '아래에서 Elume이 설명하는 내용',
		'safe-op': (n: number) =>
			n === 1
				? '이 작업이 실행될 때 Safe가 하는 호출이에요. Safe 주소에서 해당 체인으로 보내져요.'
				: `이 작업이 실행될 때 Safe가 차례로 하는 호출 ${n}건이에요. Safe 주소에서 해당 체인으로, 나눌 수 없는 하나의 배치로 보내져요.`,
		'safe-op-whole': '작업 전체: 엔진은 SafeOp를 이 계정의 ERC-4337 사용자 작업으로 읽어요.',
		'user-op': (n: number) =>
			n === 1
				? '이 사용자 작업이 실행될 때 계정이 하는 호출이에요. 계정 주소에서 해당 체인으로 보내져요.'
				: `이 사용자 작업이 실행될 때 계정이 차례로 하는 호출 ${n}건이에요. 계정 주소에서 해당 체인으로, 나눌 수 없는 하나의 배치로 보내져요.`,
		'user-op-whole': '사용자 작업 전체: 엔진은 이것을 이 계정의 ERC-4337 사용자 작업으로 읽어요.',
		creation: '이 소유자, 임계값, 팩토리, setup은 서명되는 initCode가 인코딩한 그대로예요.',
		creationAddress: '팩토리가 SafeOp의 Safe 주소에 계정을 만드는지는 여기서 확인하지 않았어요.',
		creationSetup:
			'setup의 delegatecall이 새 계정에 무엇을 하는지는 여기서 실행하거나 설명하지 않았어요.',
		attributed: (v: string) =>
			`보내는 계정과 체인은, 해시되는 값 가운데 EntryPoint v${v}가 사용자 작업에서 그것들을 두는 자리의 값이에요. 요청의 다른 부분은 그것들을 밝히지 않아요.`,
		executesAccount:
			'계정이 이 호출들을 한다는 것은 일반적인 구현(Coinbase Smart Wallet, ERC-7579 계정)에서 execute 함수가 하는 일에 근거해요. 계정의 코드는 여기서 확인하지 않았어요.',
		atomicAccount:
			'계정의 배치 함수는 하나라도 실패하면 모든 호출을 되돌린다고 보고, 엔진에는 나눌 수 없는 하나의 배치로 줘요. 계정의 코드는 여기서 확인하지 않았어요.',
		runAccount:
			'보고서는 계정이 직접 보낸 것처럼 호출을 실행해요. EntryPoint나 계정의 검증(패스키 서명, nonce)은 실행하지 않으므로, 이 작업이 받아들여질지는 알 수 없어요.',
		'safe-tx': 'Safe 트랜잭션 자체: 엔진은 Safe의 execTransaction을 통해 실행해요.',
		message: 'Safe가 서명하는 메시지예요. Safe의 personal_sign 요청으로 읽어요.',
		'typed-data': 'Safe가 서명하는 타입 데이터예요. Safe의 eth_signTypedData_v4 요청으로 읽어요.',
		approval:
			'이 서명이 승인하는 멀티시그 트랜잭션이에요. 멤버 계정의 eth_signTypedData_v4 요청으로 읽어요.',
		checks:
			'엔진에 주는 내용으로 요청을 다시 만들면 같은 챌린지가 나와요. 엔진은 서명되는 내용 그대로를 읽어요.',
		checksFailed:
			'엔진에 줄 내용으로 요청을 다시 만들면 같은 챌린지가 나오지 않아서, Elume은 설명하지 않아요.',
		checksHow: '엔진에 주는 요청으로 챌린지를 다시 계산함',
		executes:
			'Safe가 이 호출들을 한다는 것은 Safe4337Module 코드에 근거해요. executeUserOp는 Safe가 그 호출을 실행하게 하고, MultiSend로의 delegatecall은 각 항목을 Safe의 호출로 실행해요. 검증 컨트랙트 주소의 모듈은 여기서 확인하지 않았어요.',
		erc1271:
			'이것이 Safe 자신의 서명(ERC-1271)으로 인정된다는 것은 Safe의 폴백 핸들러(CompatibilityFallbackHandler)에 근거하며, 여기서 확인하지 않았어요.',
		approves:
			'이것이 멤버의 승인으로 인정된다는 것은 멀티시그가 이 트랜잭션 데이터에 대해 멤버의 isValidSignature로 컨트랙트 서명을 확인하는 데 근거하며, 여기서 확인하지 않았어요.',
		signer:
			'요청에는 어느 소유자가 서명하는지 나와 있지 않아요. 엔진에는 서명자로 Safe 자신의 주소를 주므로, 실행에 필요한 승인은 가정이에요(어떤 것인지는 보고서에 나와요).',
		atomic:
			'MultiSend는 항목을 차례로 실행하고, 하나라도 실패하면 모두 되돌려요. 엔진에는 나눌 수 없는 하나의 배치로 줘요.',
		limitsTitle: '아래 보고서로는 알 수 없는 것',
		run: '보고서는 Safe가 직접 보낸 것처럼 호출을 실행해요. EntryPoint, 모듈, 계정의 검증(패스키 서명, nonce)은 실행하지 않으므로, 이 작업이 받아들여질지는 알 수 없어요.',
		gas: 'paymaster가 지정돼 있지 않아요. ERC-4337에 따라 네트워크 수수료는 계정이 내며, 최대 위의 값까지예요. 보고서의 실행에서는 수수료를 빼지 않아요.',
		gasPaymaster:
			'paymaster가 지정돼 있어요. 네트워크 수수료를 계정 대신 paymaster가 낼 수 있어요. Elume은 paymaster를 읽거나 확인하지 않아요.',
		window:
			'EntryPoint는 서명된 유효 기간 안에서만 이 작업을 받아들여요. 보고서의 실행에서는 유효 기간을 적용하지 않아요.',
		undeployed:
			'계정은 먼저 initCode로 배포돼요. 보고서의 실행에서는 배포하지 않고, 지금 체인에 있는 그대로의 주소에서 호출을 보내요.',
		userOp: 'SafeOp를 사용자 작업으로 설명하기',
		calls: 'Safe가 하는 호출로 설명하기',
		userOpAccount: '사용자 작업으로 설명하기',
		callsAccount: '계정이 하는 호출로 설명하기',
		request: '엔진에 준 요청',
		below: '아래는 그 요청에 대한 Elume의 일반 보고서예요. 각 서술에는 고유한 표시가 붙어 있어요.'
	},
	none: {
		text: '이 챌린지는 로그인이나 증명용 논스 같은 텍스트예요. Elume은 서명되는 내용을 보여 줄 수 있지만, 사이트나 컨트랙트가 그것으로 무엇을 하는지는 알 수 없어요.',
		create:
			'새 패스키예요. 인증기는 키를 증명할 때 이 챌린지를 기록하며, 이것은 어떤 트랜잭션도 승인하지 않아요. Elume의 엔진이 설명할 내용은 없어요.',
		unattributed:
			'SignThis가 해시되는 내용 안에서 호출을 찾았지만, 어느 계정이 어느 체인에서 하는지 요청에 정해져 있지 않아요. Elume은 서명되는 내용을 보여 주되, 이 호출들을 어떤 계정에도 돌리지 않아요.',
		other:
			'Elume은 서명되는 내용을 보여 줄 수 있지만, 컨트랙트가 그것으로 무엇을 하는지는 알 수 없어요. SignThis가 이 레시피에서 트랜잭션, 메시지, 타입 데이터를 알아보지 못했어요.'
	},
	privacy:
		'이 요청을 읽고 챌린지를 계산하는 일은 이 페이지 안에서 이루어져요. 요청은 Elume 서버로 보내지지 않아요(링크에서는 # 뒤에 있고, 브라우저는 주소의 이 부분을 보내지 않아요). 무엇을 하는지 설명할 때는 다른 요청처럼 체인을 읽어요. 호출과 그 안의 주소는 RPC 노드(기본값은 Elume의 릴레이)와 공개 레지스트리로 보내져요.',
	privacyLink: '무엇이 어디로 보내지는지'
} satisfies SignThisStrings;
