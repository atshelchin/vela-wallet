/** AirKeys 패널의 문구, 한국어(구조는 en.ts 참고). */
import type { AirKeysStrings } from './en.ts';

export const airkeysKo = {
	title: 'AirKeys 서명 요청',
	digits: {
		label: '휴대폰과 비교하세요',
		compare: '휴대폰은 서명할 내용의 앞자리를 보여 줘요. 둘은 같아야 해요.',
		how: 'Elume이 여기서 요청으로 계산함'
	},
	what: {
		safeTx: 'Safe 트랜잭션',
		typed: (type: string) => `타입 데이터: ${type}`,
		message: '메시지(personal_sign)',
		messageHex: '바이트로 된 메시지(출력 가능한 텍스트가 아님)',
		safe: 'Safe',
		contract: '검증 컨트랙트',
		chain: '체인',
		chainHow: '서명되는 chainId로 붙인 이름',
		safeTxHash: '다이제스트는 이 트랜잭션의 safeTxHash예요.',
		safeTxHashHow:
			'Safe가 트랜잭션에 대해 직접 계산하는 해시예요. 컨트랙트가 Safe(v1.3.0 이상)라는 전제에 기대며, 여기서 확인하지 않았어요'
	},
	signer: {
		label: (index: number) => `서명 계정: AirKeys 계정 #${index}`,
		eoa: '일반 계정(EOA)',
		how: '요청에 적힌 계정이에요. 휴대폰은 그 번호에 있는 자기 계정일 때만 서명해요'
	},
	proves: {
		title: '같은 숫자가 증명하는 것',
		yes: '휴대폰이 서명하려는 것은 Elume이 여기서 읽은 데이터예요.',
		no: 'Elume은 휴대폰을 볼 수 없어서, 휴대폰이 이 코드를 그대로 촬영했는지 알 수 없어요. 여덟 자리는 짧은 확인일 뿐이에요. 작정한 사람은 같은 숫자로 시작하는 다른 데이터를 만들 수 있어요.',
		not: '이 숫자는 데이터가 무엇을 하는지 아무것도 알려 주지 않아요. 그것은 아래 보고서가 설명해요.'
	},
	details: {
		title: '다이제스트와 Elume이 설명하는 내용',
		digest: '전체 다이제스트',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ 길이 ‖ 메시지)',
		copy: '다이제스트 복사',
		id: '요청 id',
		checks: (method: string) =>
			`Elume은 아래에서 이것을 이 계정의 ${method} 요청으로 설명해요. 그 요청으로 다시 만들면 다이제스트가 같아요.`,
		checksHow: '엔진에 주는 요청으로 다이제스트를 다시 계산함',
		checksFailed:
			'Elume이 엔진에 줄 요청으로 다시 만들면 다이제스트가 같지 않아서, Elume은 설명하지 않아요.',
		threshold:
			'소유자 한 명의 서명으로는 실행되지 않아요. 충분한 수의 소유자(임계값)가 서명하면 Safe가 실행해요. 아래 보고서는 가능하면 소유자, 임계값, nonce를 체인에서 읽어요.',
		request: '엔진에 준 요청',
		below: '아래는 그 요청에 대한 Elume의 일반 보고서예요. 각 서술에는 고유한 표시가 붙어 있어요.'
	},
	stopped: {
		head: 'AirKeys 요청이지만 유효하지 않아요. 휴대폰은 이 요청을 거부해요.',
		reason: '이유',
		rule: 'Elume이 여기서 AirKeys 프로토콜 규칙에 따라 확인했어요. 서명되는 것이 없으니 비교할 숫자도 없어요.',
		why: {
			too_large: '요청이 1 MiB를 넘어요.',
			not_json: '요청이 UTF-8로 된 JSON 객체 하나가 아니에요.',
			member_twice: '한 객체에 같은 이름의 멤버가 두 번 있어요.',
			bad_number: '2^53 − 1 이하의 정수가 아닌 JSON 숫자예요(더 큰 수는 문자열로 쓰세요).',
			lone_surrogate: '텍스트에 짝이 없는 서로게이트 이스케이프가 있어요. 이것은 문자가 아니에요.',
			null_field: '값이 null인 필드가 있어요.',
			version: '프로토콜 버전 1("airkeys": 1)만 읽어요.',
			type: 'Elume은 AirKeys "evm-sign" 요청만 읽어요.',
			unknown_field: '프로토콜에 정의되지 않은 필드예요.',
			missing_field: '프로토콜이 요구하는 필드가 없어요.',
			bad_id: 'id는 문자, 숫자, "_", "-"로 된 1~64자여야 해요.',
			bad_from: '"from"은 "index"와 "address"가 있는 객체여야 해요.',
			bad_index: '계정 번호는 0부터 2147483647까지의 정수여야 해요.',
			bad_address: '주소가 0x와 16진수 40자리로 되어 있지 않아요.',
			bad_checksum: '주소의 대소문자가 EIP-55 체크섬과 맞지 않아요.',
			both_payloads: '"typedData"와 "message"가 둘 다 있어요. 요청에는 하나만 있어야 해요.',
			no_payload: '"typedData"도 "message"도 없어요. 서명할 것이 없어요.',
			bad_message:
				'메시지는 0x와 소문자 16진수여야 하며, 바이트마다 두 자리이고 적어도 1바이트여야 해요.',
			bad_typed_data: '이 타입 데이터는 eth_signTypedData_v4 방식으로 해시할 수 없어요.'
		} as Record<string, string>
	},
	privacy:
		'이 요청을 읽고 다이제스트를 계산하는 일은 이 페이지 안에서 이루어져요. 요청은 Elume 서버로 보내지지 않아요. 무엇을 하는지 설명할 때는 다른 요청처럼 체인을 읽어요.',
	privacyLink: '무엇이 어디로 보내지는지'
} satisfies AirKeysStrings;
