/**
 * 핵심 항목 제목을 쉬운 말로: 무엇인지 한 문장, 그게 무슨 뜻인지 한 줄(눌러야 보여요).
 * 무엇이고 무엇을 가능하게 하는지만 말하고, 평가나 조언은 하지 않아요.
 * 동적 제목은 CORE_TITLES의 `{}` 패턴을 키로 쓰고, `v.args`에 그 값이 들어 있어요.
 * 값(`${…}`) 바로 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않아요(의, 에서, 에는, 만, 만큼만 붙여요).
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'이 프록시가 실제로 실행하는 코드에는 공개되어 확인할 수 있는 소스 코드가 없어요.',
	'Partial match':
		'이 프록시가 실제로 실행하는 코드는 공개된 소스 코드와 일치하지만, 글자 하나하나까지 같지는 않아요.',
	Verified: '이 프록시가 실제로 실행하는 코드에는 공개되어 확인할 수 있는 소스 코드가 있어요.',
	'Code on chain not read': '이 프록시가 실제로 실행하는 코드를 이번에는 온체인에서 읽지 않았어요.',
	'The sources do not reproduce the code':
		'이 프록시가 실제로 실행하는 코드가 공개된 소스 코드를 컴파일한 결과와 일치하지 않아요.',
	'Not verified locally':
		'이 프록시가 실제로 실행하는 코드를 이 브라우저에서 다시 확인하지 않았어요.',
	'Not compiled locally':
		'이 프록시의 구현 컨트랙트 소스 코드를 이 브라우저에서 다시 컴파일해 확인하지는 않았어요.',
	'Sources could not be looked up':
		'이 프록시의 구현 컨트랙트 소스 코드를 이번에는 조회하지 못했어요.'
};

export const plainKo: Catalogue = {
	'What the signed authorization does': {
		say: '여기에 서명하면, 이 서명이 담긴 트랜잭션이면 어떤 것이든 내 계정에서 위임 대상의 코드가 실행될 수 있어요.',
		observer:
			'이 위임 서명이 담긴 트랜잭션이면 어떤 것이든 보낸 사람 계정에서 위임 대상의 코드가 실행될 수 있어요.',
		means:
			'서명된 위임 데이터를 가진 사람은 누구나, 어떤 계정이 보내는 EIP-7702 트랜잭션에든 이 데이터를 넣을 수 있어요. 그러면 계정은 위임 대상의 코드를 실행하고, 다른 위임 서명으로 바뀌기 전까지 그 코드가 계정이 가진 모든 것을 제어해요.'
	},
	"The authorization's nonce is already used": {
		say: '이 위임 서명의 논스는 이미 사용됐어요. 그래서 효력이 생기지 않아요.',
		means:
			'계정의 현재 논스가 서명된 논스를 이미 지났어요. 논스가 맞지 않는 위임 서명은 프로토콜이 건너뛰어요.'
	},
	'The authorization is for a later nonce': {
		say: '이 위임 서명의 논스는 계정의 현재 논스보다 뒤예요.',
		means: '계정이 그 앞의 논스를 모두 쓴 뒤에야 효력이 생길 수 있어요.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: '이 위임 서명의 논스가 현재 논스인지 확인할 수 없어요.',
		means:
			'계정이 적혀 있지 않아서(서명되지 않은 위임 데이터에는 계정이 없어요) 논스를 읽지 못했어요. 그래서 프로토콜이 이 위임을 적용할지는 알 수 없어요.'
	},
	"The signature is another account's": {
		say: '서명에서 복원한 계정이 서명을 요청받은 계정과 달라요.',
		means:
			'위임 데이터가 다른 키로 서명됐어요. 이대로라면 적힌 계정이 아니라 서명한 그 계정이 위임돼요.'
	},
	"The order's zone has no code": {
		say: '주문에 지정된 zone 주소에는 읽은 블록 시점에 코드가 없어요.',
		means:
			'제한된 주문(restricted order)은 주문자 본인이 체결하거나, zone이 허용해야 체결할 수 있어요. 이 주소에는 허용해 줄 컨트랙트 코드가 없어요.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'ERC-1271로 서명을 확인하는 쪽은 보낸 사람 계정이 실행하는 코드(EIP-7702)에 물어보고, 무엇을 받아들일지는 그 코드가 정해요.',
		say: '내 계정은 위임된 코드를 실행하고 있어서, 이 서명을 그 코드가 확인할 수도 있어요.',
		observer:
			'보낸 사람 계정은 위임된 코드를 실행하고 있어서, 이 서명을 그 코드가 확인할 수도 있어요.',
		means:
			'ERC-1271로 서명을 확인하는 쪽은 내 계정이 실행하는 코드(EIP-7702)에 물어보고, 무엇을 받아들일지는 그 코드가 정해요.'
	},
	// 블라인드 테스트 4(코어): 일괄 승인 속 한 항목의 만료, 다른 체인, 일괄 호출 속 DELEGATECALL, 로그인.
	'An allowance has already expired': {
		say: '이 서명에 담긴 승인 중 하나는 이미 만료됐어요.',
		means:
			'여러 토큰을 한꺼번에 승인하는 서명에서는 토큰마다 만료 시각이 따로 있어요. 이 승인은 만료 시각이 지나서 이것만 더 이상 쓸 수 없고, 나머지는 각자의 만료 시각을 따라요.'
	},
	'The typed data is for another chain': {
		say: '구조화 데이터에 적힌 체인이 요청과 함께 전달된 체인과 달라요.',
		means: '서명은 지갑이 어느 체인에 있든 상관없이, 도메인에 적힌 체인에서 확인돼요.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: '일괄 호출 안의 호출 하나가 DELEGATECALL이에요.',
		means:
			'그 코드는 Safe의 권한으로 실행되고, Safe의 스토리지와 자산을 제어할 수 있어요. 주소는 단계 ①에 있어요.'
	},
	'Data may be a hash': {
		say: '메시지가 32바이트예요. 어떤 데이터의 해시일 수도 있어요.',
		means:
			'해시에 서명하면 그 해시가 가리키는 것(트랜잭션, Safe 트랜잭션, 메시지)에 서명하는 셈이에요. 32바이트만 봐서는 그게 무엇인지 알 수 없어요.'
	},
	'A key appears twice in the typed data': {
		say: '구조화 데이터에 같은 키가 두 번 나와요.',
		means:
			'프로그램마다 그 키의 값을 다르게 읽을 수 있어요. 지갑이 보여 주는 값과 컨트랙트가 확인하는 값이 다를 수 있어요.'
	},
	'The message holds hidden or direction-changing characters': {
		say: '메시지에 보이지 않는 문자나 글자 방향을 바꾸는 문자가 들어 있어요.',
		means:
			'화면에 보이는 글과 실제로 서명하는 내용이 다를 수 있어요. Elume에서는 이런 문자를 이스케이프 형태로 보여 줘요.'
	},
	'One owner can act alone': {
		say: '이후에는 소유자 한 명만 서명해도 이 Safe에서 트랜잭션을 실행할 수 있어요.',
		means: '필요 서명 수가 1이에요. 소유자 누구든 혼자서 Safe가 가진 모든 것을 쓸 수 있어요.'
	},
	'What the inner message is': {
		say: '안에 담긴 메시지가 무엇인지 여기서는 확인할 수 없어요.',
		means:
			'Safe 메시지가 감싼 데이터에 읽을 수 있는 형식이 없어요. Elume에서는 길이와 바이트를 보여 줘요.'
	},
	'The sign-in URI is on another host than its domain': {
		say: '로그인 메시지의 URI가 메시지에 적힌 도메인과 다른 호스트에 있어요.',
		means: '이 서명으로 로그인하는 세션은 메시지에 적힌 도메인이 아니라 URI의 호스트에 속해요.'
	},
	'Sign-in resources on other hosts': {
		say: '로그인 메시지가 다른 호스트의 리소스 권한도 함께 줘요.',
		means:
			'메시지에는 자기 도메인 말고 다른 사이트의 리소스도 적혀 있어요. 어떤 것인지는 단계 ①에 있어요.'
	},
	'The sign-in has no expiration time': {
		say: '로그인 메시지에 만료 시각이 적혀 있지 않아요.',
		means: '이 서명으로 로그인하는 세션이 언제 끝나는지 메시지에 적혀 있지 않아요.'
	},
	'The sign-in expires far in the future': {
		say: '이 로그인은 1년 이상 유효할 수 있어요.',
		means: '만료 시각이 발급 시각으로부터 1년 이상 뒤예요.'
	},
	"The sign-in domain is the message's claim": {
		say: '로그인 메시지에 적힌 사이트는 메시지가 그렇게 밝힌 것일 뿐이에요.',
		means:
			'지갑은 이 도메인을 실제로 요청한 사이트와 비교해요. Elume에서는 그 사이트를 볼 수 없어서, 이 도메인은 메시지의 주장으로 남아요.'
	},
	'Called function: no database name fits': {
		say: '함수 시그니처 데이터베이스에 이 호출과 맞는 이름이 없어요.',
		means:
			'데이터베이스에 이 함수 셀렉터(호출할 함수를 가리키는 앞 4바이트)의 이름은 있지만, 인자가 호출 데이터와 맞는 이름은 없어요. 그래서 어떤 함수인지 알아내지 못했어요.'
	},
	'On a block list': {
		say: '상대방이 차단 목록에 올라 있어요.',
		means:
			'목록을 펴낸 쪽에서 이 주소를 거부 대상으로 지정했어요. 이는 목록에 관한 사실이고, Elume의 판단이 아니에요. 어떤 목록인지는 단계 ①에 있어요.'
	},
	"A token's events and its balance differ by rounding": {
		say: '토큰 이벤트의 금액과 잔액 변화가 반올림만큼 달라요.',
		means:
			'토큰 이벤트가 알린 금액과 잔액이 실제로 바뀐 금액이 최소 단위 1 정도 차이 나요. 지분(share)으로 잔액을 관리하는 토큰은 반올림할 때 이런 차이가 생겨요.'
	},
	"A token's events and its balances disagree": {
		say: '토큰 이벤트의 금액과 잔액 변화가 달라요.',
		means:
			'토큰이 스스로 낸 이벤트의 금액이 이번 실행에서 잔액이 실제로 바뀐 금액과 달라요(지분으로 잔액을 관리하는 토큰은 반올림할 때 최소 단위 1만큼 다를 수 있어요).'
	},
	'The request fails in simulation': {
		say: '이번 시뮬레이션에서 이 요청은 실패해요. 컨트랙트가 실행을 멈추기 때문에, 요청이 하려던 일은 하나도 일어나지 않아요.',
		means:
			'시뮬레이션은 읽어 온 체인 상태에서 요청을 실행했고, 그 상태에서는 호출이 실패(revert)해요. 실패 사유는 단계 ②에 컨트랙트가 준 그대로 있어요.'
	},
	'The calldata is not encoded canonically': {
		say: '호출 데이터에 함수가 읽는 부분 말고도 남는 바이트나 위치가 어긋난 바이트가 있어요.',
		means:
			'호출 데이터를 해석하는 지갑은 컨트랙트가 실제로 실행하는 것과 다른 내용을 보여 줄 수 있어요. 남는 바이트(패딩, 뒤에 붙은 데이터)는 함수가 무시하지만, 서명에는 그대로 들어가요.'
	},
	"A router command's input is not encoded canonically": {
		say: '라우터 명령 중 하나에 남는 바이트나 위치가 어긋난 바이트가 있어요.',
		means: '그 명령에 대해 지갑이 보여 주는 내용이 라우터가 실제로 실행하는 것과 다를 수 있어요.'
	},
	'The calldata does not fit the function': {
		say: '호출 데이터가 함수가 기대하는 형태와 맞지 않아요.',
		means:
			'Elume에서는 함수가 읽는 방식대로 인자를 읽을 수 없었어요. 이 호출이 무엇을 하는지는 확인되지 않았어요.'
	},
	'No candidate signature fits the calldata': {
		say: '알려진 함수 시그니처 중 이 바이트와 맞는 것이 없어요.',
		means: '어떤 함수를 어떤 인자로 호출하는지 Elume에서 알아내지 못했어요.'
	},
	'More than one signature fits these bytes': {
		say: '알려진 함수 중 이 바이트와 맞는 것이 여러 개예요.',
		means: '바이트만으로는 어느 함수인지 알 수 없어요.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: '읽기 쉬운 설명이 깔끔하게 디코딩되지 않는 바이트를 바탕으로 만들어졌어요.',
		means: '설명이 보여 주는 내용이 컨트랙트가 읽는 내용과 정확히 같지 않을 수 있어요.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: '읽기 쉬운 설명에 서명하는 바이트에는 없는 값이 나와요.',
		means:
			'여기 나온 값은 Elume에서 요청의 바이트를 디코딩해 읽은 거예요. 그 설명은 설명을 쓴 쪽의 주장이에요.'
	},
	// 승인과 서명
	'Grants an allowance': {
		observerMeans:
			'승인한 뒤에는 상대방이 보낸 사람에게 다시 묻지 않고 승인 범위 안에서 토큰을 옮길 수 있어요.',
		say: '상대방이 내 토큰을 쓸 수 있게 해요. 내가 철회하기 전까지 유효해요.',
		observer: '상대방이 보낸 사람의 토큰을 쓸 수 있게 해요. 보낸 사람이 철회하기 전까지 유효해요.',
		means: '승인한 뒤에는 상대방이 나에게 다시 묻지 않고 승인 범위 안에서 토큰을 옮길 수 있어요.'
	},
	'Grants a token allowance': {
		observerMeans:
			'한도를 다 쓰거나 보낸 사람이 철회하기 전까지, 상대방은 언제든 그 토큰을 옮길 수 있어요.',
		say: '상대방이 내 토큰을 정해진 한도까지 쓸 수 있게 해요.',
		observer: '상대방이 보낸 사람의 토큰을 정해진 한도까지 쓸 수 있게 해요.',
		means: '한도를 다 쓰거나 내가 철회하기 전까지, 상대방은 언제든 그 토큰을 옮길 수 있어요.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'무제한 승인은 보낸 사람이 나중에 받는 이 토큰까지 포함해요. 보낸 사람이 철회하기 전까지 유효해요.',
		say: '상대방이 내가 가진 이 토큰을 금액 제한 없이 쓸 수 있게 해요.',
		observer: '상대방이 보낸 사람이 가진 이 토큰을 금액 제한 없이 쓸 수 있게 해요.',
		means: '무제한 승인은 내가 나중에 받는 이 토큰까지 포함해요. 내가 철회하기 전까지 유효해요.'
	},
	'Grants an unlimited token allowance by permit': {
		say: '이 서명으로 상대방은 이 토큰을 금액 제한 없이 쓸 수 있게 돼요. 내가 트랜잭션을 따로 보내지 않아도 돼요.',
		observer:
			'이 서명으로 상대방은 이 토큰을 금액 제한 없이 쓸 수 있게 돼요. 보낸 사람이 트랜잭션을 따로 보내지 않아도 돼요.',
		means:
			'이런 Permit 서명은 누구나 체인에 제출할 수 있어요. 제출되면 무제한 승인과 똑같이 작동해요.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'정해진 금액과 기간 안에서, 상대방은 다시 묻지 않고 Permit2를 거쳐 보낸 사람의 토큰을 옮길 수 있어요.',
		say: '상대방이 Permit2를 거쳐 내 토큰을 옮길 수 있게 해요.',
		observer: '상대방이 Permit2를 거쳐 보낸 사람의 토큰을 옮길 수 있게 해요.',
		means:
			'정해진 금액과 기간 안에서, 상대방은 다시 묻지 않고 Permit2를 거쳐 내 토큰을 옮길 수 있어요.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'승인이 만료되거나 철회되기 전까지, 보낸 사람이 가진 이 토큰은 얼마든 Permit2를 거쳐 옮겨질 수 있어요.',
		say: '상대방이 Permit2를 거쳐 이 토큰을 금액 제한 없이 옮길 수 있게 해요.',
		means:
			'승인이 만료되거나 철회되기 전까지, 내가 가진 이 토큰은 얼마든 Permit2를 거쳐 옮겨질 수 있어요.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'한도가 없어요. 만료되기 전까지 보낸 사람 지갑에 있는 이 토큰은 전부 옮겨질 수 있어요.',
		say: '상대방은 Permit2를 거쳐 내가 가진 이 토큰을 전부 옮길 수 있어요.',
		observer: '상대방은 Permit2를 거쳐 보낸 사람이 가진 이 토큰을 전부 옮길 수 있어요.',
		means: '한도가 없어요. 만료되기 전까지 내 지갑에 있는 이 토큰은 전부 옮겨질 수 있어요.'
	},
	'Unlimited allowance': {
		observerMeans: '보낸 사람이 철회하기 전까지 계속 유효해요.',
		say: '상대방은 내가 가진 이 토큰을 지금 있는 것도, 나중에 받는 것도 전부 옮길 수 있어요.',
		observer:
			'상대방은 보낸 사람이 가진 이 토큰을 지금 있는 것도, 나중에 받는 것도 전부 옮길 수 있어요.',
		means: '내가 철회하기 전까지 계속 유효해요.'
	},
	'The allowance never expires': {
		observerMeans: '보낸 사람이 철회하거나 한도를 다 쓰기 전까지 유효해요.',
		say: '이 승인에는 사실상 만료일이 없어요.',
		means: '내가 철회하거나 한도를 다 쓰기 전까지 유효해요.'
	},
	'No practical deadline': {
		say: '이 서명에는 사실상 기한이 없어요.',
		means: '사용되기 전까지는 언제든 제출될 수 있어요.'
	},
	'Already expired': {
		say: '이 서명은 기한이 지났어요.',
		means: '기한이 최신 블록보다 이전이라 체인이 받아들이지 않아요. 더 이상 쓸 수 없어요.'
	},
	'The nonce is already used': {
		say: '이 서명의 논스는 이미 사용됐어요.',
		means: '논스는 한 번만 쓸 수 있어요. 이 논스는 이미 쓰였으니, 이 서명은 더 이상 효력이 없어요.'
	},
	'Permit2 cannot move this token yet': {
		say: '이 토큰에 대해 Permit2를 승인하지 않은 상태라서, 이 서명으로는 아직 이 토큰을 옮길 수 없어요.',
		observer:
			'보낸 사람은 이 토큰에 대해 Permit2를 승인하지 않은 상태라서, 이 서명으로는 아직 이 토큰을 옮길 수 없어요.',
		means: 'Permit2를 따로 승인한 뒤에야 이 서명을 쓸 수 있어요.'
	},
	'The recipient is not signed': {
		say: '토큰이 최종적으로 어디로 가는지는 서명하는 내용에 들어 있지 않아요.',
		observer: '토큰이 최종적으로 어디로 가는지는 보낸 사람이 서명한 내용에 들어 있지 않아요.',
		means: '서명을 쓰는 쪽이 토큰을 어디로 보낼지 정해요.'
	},
	'The spender has no code': {
		say: '승인을 받는 주소에 컨트랙트 코드가 없어요.',
		means: '키로 제어하는 계정일 수도 있고, 이 체인에 배포되지 않은 컨트랙트일 수도 있어요.'
	},
	'Who the spender is': {
		say: '승인 대상이 누구인지 Elume에서 조회하지 않았어요.',
		means: '알려진 컨트랙트인지, 누군가의 계정인지는 확인하지 않았어요.'
	},
	'What it lets someone do': {
		say: '서명을 넘기고 나면, 누군가 이 서명으로 서명에 적힌 일을 할 수 있어요.',
		observer: '보낸 사람이 서명을 넘기고 나면, 누군가 이 서명으로 서명에 적힌 일을 할 수 있어요.',
		means: '서명을 쓸지, 언제 쓸지는 서명을 가진 쪽이 정해요.'
	},
	'Grants a delegate': {
		say: '다른 주소가 컨트랙트 안에서 나를 대신해 작업할 수 있게 해요.',
		observer: '다른 주소가 컨트랙트 안에서 보낸 사람을 대신해 작업할 수 있게 해요.',
		means:
			'대리인이 그 안에서 무엇을 할 수 있는지(대출, 인출, 포지션 이동)는 그 컨트랙트의 코드가 정해요.'
	},
	'Transfers ownership': {
		say: '컨트랙트의 소유권을 다른 주소에 넘겨요.',
		means:
			'새 소유자가 무엇을 할 수 있는지(업그레이드, 설정 변경, 보관 중인 자산 이동)는 그 컨트랙트의 코드가 정해요.'
	},
	'Delegates the account (EIP-7702)': {
		say: '내 계정이 다른 컨트랙트의 코드를 실행하게 해요(EIP-7702).',
		observer: '보낸 사람 계정이 다른 컨트랙트의 코드를 실행하게 해요(EIP-7702).',
		means: '한번 설정되면, 그 코드가 계정이 가진 모든 것을 제어할 수 있어요.'
	},
	'Delegation assumed': {
		observerMeans:
			'요청에 서명된 위임이 없어서, Elume에서는 이 체인과 보낸 사람의 다음 논스에 맞는 위임을 가정해요. 위임이 다르면 결과도 달라져요.',
		say: '이 확인은 내가 위임에 서명한다고 가정해요.',
		observer: '이 확인은 보낸 사람이 위임에 서명한다고 가정해요.',
		means:
			'요청에 서명된 위임이 없어서, Elume에서는 이 체인과 내 다음 논스에 맞는 위임을 가정했어요. 위임이 다르면 결과도 달라져요.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: '위임한 뒤에는 내 계정으로 들어온 ETH가 남지 않고 다른 주소로 가요.',
		observer: '위임한 뒤에는 보낸 사람 계정으로 들어온 ETH가 남지 않고 다른 주소로 가요.',
		means: '시뮬레이션에서 그렇게 나타났어요. 계정의 새 코드가 받은 ETH를 그대로 넘겨요.'
	},
	'Checked through the delegate': {
		say: '여기서 확인하는 것은 내 계정이 위임한 코드예요.',
		observer: '여기서 확인하는 것은 보낸 사람 계정이 위임하는 코드예요.',
		means: '계정은 나중에 위임을 바꿀 수 있어요. 여기 설명은 지금 상태를 기준으로 해요.'
	},
	'Domain has no chain ID': {
		say: '서명 요청에 체인이 적혀 있지 않아요.',
		means:
			'도메인에 체인 ID가 없어요. 이 서명이 다른 체인에서도 받아들여지는지는 서명을 확인하는 컨트랙트가 체인을 직접 덧붙이는지에 달려 있어요. Elume에서는 이 부분을 확인하지 않았어요.'
	},
	'Not bound to a chain': {
		say: '이 서명은 다른 체인에서도 쓰일 수 있어요.',
		means: '다른 체인에서도 같은 컨트랙트가 받아들인다면, 그 체인에서도 유효해요.'
	},
	'Whether the token honours this': {
		say: '이 토큰이 이런 서명을 표준대로 처리하는지 Elume에서 확인하지 않았어요.',
		means: '토큰이 실제로 어떻게 동작하는지는 토큰 자체의 코드가 정해요.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: '지갑으로 사이트에 로그인하는 메시지예요.',
		observer: '보낸 사람의 지갑으로 사이트에 로그인하는 메시지예요.',
		means: '메시지에 적힌 사이트가 서명을 요청한 사이트와 같은지 Elume에서 확인하지 않았어요.',
		observerMeans:
			'메시지에 적힌 사이트가 보낸 사람에게 서명을 요청한 사이트와 같은지 Elume에서 확인하지 않았어요.'
	},

	// 주문
	'Part of the proceeds goes to another address': {
		say: '주문이 지급하는 것의 일부가 다른 주소로 가요.',
		means: '내가 받는 것 말고도, 주문에는 다른 사람에게 가는 지급이 적혀 있어요.',
		observerMeans: '보낸 사람이 받는 것 말고도, 주문에는 다른 사람에게 가는 지급이 적혀 있어요.'
	},
	'Almost nothing comes back to the offerer': {
		say: '이 주문은 내주는 것에 비해 돌려받는 것이 거의 없어요.',
		means:
			'주문이 나에게 지급하는 것은 모두 합쳐도 아주 적어요. 체결하는 쪽이 내가 내주는 것을 가져가요.',
		observerMeans:
			'주문이 보낸 사람에게 지급하는 것은 모두 합쳐도 아주 적어요. 체결하는 쪽이 보낸 사람이 내주는 것을 가져가요.'
	},
	'What comes back to the offerer': {
		say: '이 주문에는 내주는 것의 대가로 돌려받는 것이 적혀 있어요. 가격은 여기서 알 수 없어요.',
		observer: '이 주문에는 보낸 사람이 내주는 것의 대가로 돌려받는 것이 적혀 있어요. 가격은 여기서 알 수 없어요.',
		means: 'Elume에서 읽는 것은 수량이지, 각 항목의 가치가 아니에요. 둘을 직접 비교해 보세요.'
	},
	'Nothing comes back to the signer': {
		say: '내가 내주기만 하고, 이 주문이 지급하는 것은 모두 다른 주소로 가요.',
		observer: '보낸 사람이 내주기만 하고, 이 주문이 지급하는 것은 모두 다른 주소로 가요.',
		means: '체결하는 쪽이 내가 내주는 것을 가져가고, 주문이 지급하는 것 중 나에게 오는 것은 없어요.',
		observerMeans:
			'체결하는 쪽이 보낸 사람이 내주는 것을 가져가고, 주문이 지급하는 것 중 보낸 사람에게 오는 것은 없어요.'
	},
	'Cancelling it before it is used': {
		say: '이 서명을 쓰이기 전에 취소하는 방법: 승인 철회가 아니라 논스로 취소해요.',
		means: '승인을 철회해도 이 서명은 여전히 쓸 수 있어요. 논스를 먼저 써 버려야만 취소돼요.'
	},
	'The sign-in account is not the signer': {
		say: '이 메시지가 로그인시키는 계정은 서명을 요청받은 계정과 달라요.',
		means: '서명은 내 것이 되지만, 서명하는 메시지에는 다른 계정이 적혀 있어요.',
		observerMeans: '서명은 보낸 사람의 것이 되지만, 서명하는 메시지에는 다른 계정이 적혀 있어요.'
	},
	'A module can act for the Safe alone': {
		say: '모듈을 켜는 요청이에요. 그러면 이 모듈은 소유자 서명 없이도 Safe에서 무엇이든 옮길 수 있어요.',
		means: '모듈을 끌 때까지, 소유자의 필요 서명 수가 이 모듈에는 적용되지 않아요.'
	},
	"Another account's assets move": {
		say: '이번 실행에서 다른 계정의 자산이 빠져나가요.',
		means: '재실행 결과, 보낸 사람이 아닌 다른 계정에서 자산이 빠져나가요.'
	},
	'The data reads as a grant, but the address has no code': {
		say: '데이터는 권한 부여처럼 읽히지만, 호출한 주소에 코드가 없어서 거기서는 아무것도 실행되지 않아요.',
		means: '읽은 블록 시점에는 이 호출이 아무 권한도 주지 않고 아무것도 옮기지 않아요. 다만 나중에 그 주소에 코드가 배포될 수는 있어요.'
	},
	'Nothing comes back to the offerer': {
		say: '이 주문은 무언가를 내주지만, 나에게는 아무것도 지급하지 않아요.',
		observer: '이 주문은 무언가를 내주지만, 보낸 사람에게는 아무것도 지급하지 않아요.',
		means: '체결하는 쪽이 내가 내주는 것을 가져가요. 지급이 있다면 모두 다른 사람에게 가요.',
		observerMeans:
			'체결하는 쪽이 보낸 사람이 내주는 것을 가져가요. 지급이 있다면 모두 다른 사람에게 가요.'
	},
	'Payments to others': {
		say: '이 주문의 지급이 내 주소가 아닌 다른 주소로 가요.',
		observer: '이 주문의 지급이 보낸 사람 주소가 아닌 다른 주소로 가요.',
		means: '주문이 지급하는 것 중 일부는 다른 사람에게 가도록 정해져 있어요.'
	},
	'What comes back for each item given': {
		say: '이 주문은 여러 가지를 한꺼번에 팔아요. 하나하나가 무엇을 돌려받는지는 적혀 있지 않아요.',
		means: '돌려받는 것의 합계만 적혀 있고, 항목별로 나뉘어 있지 않아요.'
	},
	'What the items are worth': {
		say: '이 항목들이 얼마의 가치인지 Elume에서는 알지 못해요.',
		means: '여기에는 가격이 없어요. 내주는 것과 돌려받는 것만 있어요.'
	},
	'Whether the items can move': {
		say: '이 항목들을 지금 옮길 수 있는지 Elume에서 확인하지 않았어요.',
		means:
			'체결하려면 Seaport(또는 그 conduit)에 대한 내 승인이 필요해요. 그 승인은 조회하지 않았어요.',
		observerMeans:
			'체결하려면 Seaport(또는 그 conduit)에 대한 보낸 사람의 승인이 필요해요. 그 승인은 조회하지 않았어요.'
	},
	'Whether the tokens can move': {
		say: '내 매도 토큰이 정산 컨트랙트에 승인돼 있는지 Elume에서 확인하지 않았어요.',
		observer: '보낸 사람의 매도 토큰이 정산 컨트랙트에 승인돼 있는지 Elume에서 확인하지 않았어요.',
		means:
			'CoW 거래에는 CoW의 Vault Relayer에 대한 내 승인이 필요해요. 그 승인은 조회하지 않았어요.',
		observerMeans:
			'CoW 거래에는 CoW의 Vault Relayer에 대한 보낸 사람의 승인이 필요해요. 그 승인은 조회하지 않았어요.'
	},
	'The reactor cannot fill this order as signed': {
		say: '서명에 적힌 금액이 주문과 맞지 않아서, 서명한 그대로는 체결될 수 없어요.',
		means: '리액터는 주문 내용으로 전송을 다시 계산하고 서명을 확인해요. 서로 맞지 않으면 거부해요.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'UniswapX 주문처럼 보이지만, 서명을 받는 주소가 Elume 목록에 있는 UniswapX 컨트랙트가 아니에요.',
		means: 'UniswapX 주문은 보통 공개된 리액터 컨트랙트로 가요. 이 주소는 그 목록에 없어요.'
	},
	'What the witness means': {
		say: '서명에 붙은 주문 내용은 상대방 컨트랙트가 해석해요.',
		means: '그 내용이 정확히 무엇을 약속하는지 Elume에서 해석하지 않았어요.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: '이 주문의 훅이 내 토큰을 CoW의 Vault Relayer가 아닌 주소에 승인하거나 보내요.',
		observer:
			'이 주문의 훅이 보낸 사람의 토큰을 CoW의 Vault Relayer가 아닌 주소에 승인하거나 보내요.',
		means:
			'훅은 거래 전후에 자동으로 실행돼요. 이 훅은 내 서명으로 내 토큰을 쓸 권한을 다른 주소에 넘겨요.',
		observerMeans:
			'훅은 거래 전후에 자동으로 실행돼요. 이 훅은 보낸 사람의 서명으로 보낸 사람의 토큰을 쓸 권한을 다른 주소에 넘겨요.'
	},

	// 스왑
	'Accepts less than this run returned': {
		observerMeans:
			'가격이 움직이거나 다른 사람이 먼저 거래하면, 보낸 사람은 지금 보이는 것보다 훨씬 적게 받을 수 있어요.',
		say: (v) =>
			v.min && v.got
				? `이 스왑은 받는 금액이 ${v.min} 이상이면 그대로 진행돼요. 이번 시뮬레이션에서는 ${v.got}만큼 받았어요.${v.assumed ? ' 최소 수령액은 받는 토큰의 단위라고 보고 읽었어요.' : ''}`
				: '이 스왑의 최소 수령액이 이번 시뮬레이션에서 받은 금액보다 낮아요.',
		means:
			'가격이 움직이거나 다른 사람이 먼저 거래하면, 지금 보이는 것보다 훨씬 적게 받을 수 있어요.'
	},

	// 컨트랙트
	'Upgradeable proxy': {
		say: (v) => `${v.subject ?? '이 컨트랙트'}의 코드는 관리하는 쪽에서 바꿀 수 있어요.`,
		means:
			'프록시에는 실행할 코드의 주소가 저장돼 있어요. 지금 보이는 것은 현재 그 주소에 있는 코드이고, 프록시를 제어하는 쪽은 언제든 그 주소를 다른 코드로 바꿀 수 있어요.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`${v.subject ?? '이 컨트랙트'}에서 실제로 실행하는 코드가 무엇인지 두 출처의 답이 서로 달라요.`,
		means: '프록시는 호출을 받을 때마다 다른 코드에 넘겨요. 출처마다 그 코드를 다르게 가리켜요.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`${v.subject ?? '이 컨트랙트'}에서 다른 코드를 호출하지만, 흔한 프록시 구조는 아니에요.`,
		means:
			'직접 만든 프록시일 수도 있고, 라이브러리를 쓰는 코드일 수도 있어요. 실제로 무엇이 실행되는지 완전히 확인되지는 않았어요.'
	},
	'No verified sources': {
		say: (v) => `${v.subject ?? '이 컨트랙트'}에는 공개되어 확인할 수 있는 소스 코드가 없어요.`,
		means: '소스 코드가 없으면 이 컨트랙트가 무엇을 하는지 읽을 수 없어요.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `이 프록시가 실행하는 코드: ${v.args[0]}`,
		means: '프록시는 모든 호출을 그 코드에 넘기므로, 컨트랙트가 무엇을 하는지는 그 코드가 정해요.'
	},
	'Partial match': {
		say: (v) =>
			`${v.subject ?? '이 컨트랙트'}의 공개 소스 코드는 온체인 코드와 일치하지만, 글자 하나하나까지 같지는 않아요.`,
		means: '코드는 같아요. 주석, 이름, 파일 구성만 다를 수 있어요.'
	},
	'Function not in the ABI': {
		say: '호출된 함수가 이 컨트랙트의 공개 인터페이스(ABI)에 없어요.',
		means:
			'이 호출은 직접 만든 프록시나 fallback 함수처럼 Elume에서 알아내지 못한 코드로 갈 수 있어요.'
	},
	'Called function, probably {}': {
		say: (v) => `호출된 함수는 아마 ${v.args[0]} 함수일 거예요.`,
		means:
			'공개 데이터베이스에서 함수 셀렉터로 찾은 결과예요. 서로 다른 함수가 같은 셀렉터를 쓸 수 있어요.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `함수가 ${v.args[0]} 함수라면, 인자는 이렇게 읽혀요.`,
		means: '컨트랙트 자체의 인터페이스가 없어서, 찾은 함수에 맞춰 인자를 읽었어요.'
	},
	'Not a contract': {
		say: '읽은 시점에 이 주소에는 컨트랙트 코드가 없었어요(나중에 배포될 수는 있어요).',
		means:
			'지금은 이 주소로 보내는 데이터가 아무 코드도 실행하지 않아요. 나중에 무엇이 배포될지는 Elume에서 알 수 없어요.'
	},
	'Address profile': {
		say: 'Elume에서 블록 탐색기에 이 주소 정보를 물어봤어요.',
		means:
			'누가 언제 만들었는지, 트랜잭션이 몇 건인지 같은 내용이에요. 블록 탐색기가 밝힌 정보예요.'
	},
	'EntryPoint {}': {
		say: (v) => `이 주소는 EntryPoint ${v.args[0]}의 표준 주소예요.`,
		means: 'EntryPoint는 스마트 계정들이 함께 쓰는 진입 컨트랙트예요. 여기서는 주소만 확인했어요.'
	},
	'Names shown for addresses': {
		say: '이 페이지의 이름은 토큰과 주소가 스스로 밝힌 이름이에요.',
		means: '컨트랙트는 자기 이름을 무엇으로든 붙일 수 있어서, 이름마다 옆에 주소를 함께 보여 줘요.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: '표준 토큰 동작으로 보여 주고 있어요.',
		means:
			'이 컨트랙트의 표시 정의 파일을 찾지 못했어요. 함수 셀렉터가 토큰 함수의 셀렉터라서 토큰 동작으로 읽었어요. 컨트랙트가 표준 토큰처럼 동작하지 않을 수도 있어요.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: '토큰 목록과 표준 토큰 템플릿으로 읽은 동작이에요.',
		means:
			'토큰 이름은 목록에서, 함수의 뜻은 표준에서 왔어요. 실제로 무슨 일이 일어나는지는 토큰 자체의 코드가 정해요.'
	},
	'What the template says this does': {
		say: '표준 토큰 템플릿으로 읽은 동작이에요.',
		means:
			'템플릿은 함수 셀렉터만 보고 적용돼요. 실제로 무슨 일이 일어나는지는 컨트랙트의 코드가 정해요.'
	},
	'What the descriptor says this does': {
		say: '지갑 표시 정의 파일이 설명하는 동작이에요.',
		means: '이 설명은 컨트랙트 코드가 아니라 표시 정의 파일을 쓴 쪽에서 나왔어요.'
	},
	'Descriptor not attested': {
		say: '내가 신뢰하는 감사 기관 중 이 표시 정의 파일을 보증해 준 곳이 없어요.',
		means: '그래서 이 파일이 보여 주는 내용은 미리 보기일 뿐이에요.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'그 인자도 보낸 사람이 서명한 내용에는 들어 있어요. 지갑이 보여 주지 않을 뿐이에요.',
		say: '표시 정의 파일이 일부 인자를 일부러 숨겨요.',
		means: '그 인자도 서명하는 내용에는 들어 있어요. 지갑이 보여 주지 않을 뿐이에요.'
	},
	'Arguments this rendering does not show': {
		say: '서명하는 내용에 들어 있지만 이 표시에는 나오지 않는 인자가 있어요.',
		observer: '보낸 사람이 서명한 내용에 들어 있지만 이 표시에는 나오지 않는 인자가 있어요.',
		means: '표시 정의 파일은 그 인자를 보여 주지도, 숨김으로 표시하지도 않아요.'
	},
	'The rendering is incomplete': {
		say: '이 요청에는 지갑 표시 정의 파일로 읽지 못한 부분이 있어요.',
		means: '요청의 일부에 표시 형식이 없어요.'
	},
	'contract call': {
		say: '컨트랙트를 호출하는 요청이에요.',
		means:
			'이 트랜잭션은 컨트랙트의 함수를 호출해요. 무슨 일이 일어나는지는 컨트랙트의 코드가 정해요.'
	},
	'plain transfer, by shape': {
		say: '단순 전송으로 보여요.',
		means: '호출 데이터가 없어요. 받는 주소가 컨트랙트라면 그 코드가 실행될 수도 있어요.'
	},
	'Transaction type: not stated': {
		say: '요청에 트랜잭션 유형이 적혀 있지 않아요. 유형은 지갑이 정해요.',
		means: '트랜잭션 유형에 따라 네트워크 수수료 같은 필드를 채우는 방식이 달라요.'
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'이런 트랜잭션은 보낸 사람 계정의 코드를 어떤 컨트랙트의 코드로 설정할 수 있어요.',
		say: '계정의 코드를 바꾸는 트랜잭션이에요(EIP-7702).',
		means: '이런 트랜잭션은 내 계정의 코드를 어떤 컨트랙트의 코드로 설정할 수 있어요.'
	},
	'Transaction type: legacy': {
		say: '트랜잭션 유형: 레거시.',
		means: '트랜잭션 유형에 따라 네트워크 수수료 같은 필드를 채우는 방식이 달라요.'
	},
	'Transaction type: access list (EIP-2930)': {
		say: '트랜잭션 유형: 액세스 리스트(EIP-2930).',
		means: '트랜잭션 유형에 따라 네트워크 수수료 같은 필드를 채우는 방식이 달라요.'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: '트랜잭션 유형: 동적 수수료(EIP-1559).',
		means: '트랜잭션 유형에 따라 네트워크 수수료 같은 필드를 채우는 방식이 달라요.'
	},
	'Transaction type: blob (EIP-4844)': {
		say: '트랜잭션 유형: 블롭(EIP-4844).',
		means: '트랜잭션 유형에 따라 네트워크 수수료 같은 필드를 채우는 방식이 달라요.'
	},
	"The account's own call is interpreted by its code": {
		say: '스마트 계정이 실행하는 내용은 그 계정 자체의 코드가 해석해요.',
		means: '스마트 계정마다 방식이 달라서, 표시 정의 파일이 있을 때만 보여 줘요.'
	},
	'What the call forwards, by its signature': {
		say: '함수 이름으로 보면, 이 호출은 다른 호출을 넘겨서 실행해요.',
		means: '이름으로 읽은 내용이에요. 실제로 무엇이 실행되는지는 컨트랙트의 코드가 정해요.'
	},

	// 스마트 계정과 Safe
	'A failing operation is still included': {
		say: '이 유저 오퍼레이션은 실패해도 블록에 포함되고, 가스비도 내야 해요.',
		means: '실패하면 실행 결과만 되돌려지고, 가스비는 되돌려지지 않아요.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint에서 이 유저 오퍼레이션을 거부했어요. 아래는 EntryPoint를 거치지 않고 직접 실행한 결과예요.',
		means:
			'지금 그대로 보내면 실행되지 않아요. 실패한 부분이 번들러만 채워 줄 수 있는 것이라면 예외예요.'
	},
	Validation: {
		say: '이 유저 오퍼레이션은 EntryPoint의 검증을 통과하지 못해요.',
		means:
			'검증을 통과하지 못한 유저 오퍼레이션은 실행되지 않아요. Elume에서는 검증 없이 근사적으로 실행해 봤어요.'
	},
	'User operation execution context': {
		say: '이 시뮬레이션은 실제 번들과 조금 다르게 실행돼요.',
		means: '호출하는 쪽은 실제와 같지만, 트랜잭션을 보내는 주소와 가스 한도는 근삿값이에요.'
	},
	'Safe execution context': {
		say: '시뮬레이션은 Safe를 호출자로 두고 이 요청을 실행했어요.',
		means: '체인에서와 마찬가지로 Safe가 호출해요.'
	},
	'Approvals assumed': {
		say: '시뮬레이션은 다른 소유자들이 동의했다고 가정해요.',
		means:
			'Safe는 정해진 수만큼 소유자가 동의해야 실행돼요. 여기서는 동의를 가정했고, 실제 서명과 대조하지 않았어요.'
	},
	'Approvals given as approved hashes': {
		say: '시뮬레이션에서는 소유자 동의를 다른 형태로 넣었어요.',
		means:
			'Safe 입장에서는 같아요. 다만 서명 바이트를 확인하는 가드(guard)라면 차이를 볼 수 있어요.'
	},
	DELEGATECALL: {
		say: '다른 코드를 내 Safe의 권한으로 실행해요.',
		observer: '다른 코드를 보낸 사람 Safe의 권한으로 실행해요.',
		means: '그 코드는 Safe의 스토리지와 자산을 완전히 제어하게 돼요.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `${v.args[0]}의 코드를 내 Safe의 권한으로 실행해요.`,
		observer: (v) => `${v.args[0]}의 코드를 보낸 사람 Safe의 권한으로 실행해요.`,
		means: 'DELEGATECALL은 대상 코드를 Safe 안에서, Safe의 권한 그대로 실행해요.'
	},
	'DELEGATECALL, emulated': {
		say: '시뮬레이션은 대체 방식을 써서 대상의 코드를 Safe의 권한으로 실행했어요. Safe가 실제로 실행하는 방식과 똑같지는 않아요.',
		means:
			'그 코드가 보는 호출자, 호출 안에서 읽는 Safe 자체의 코드, 그리고 앞뒤의 Safe 확인 절차, 가드, 환급은 실제 실행과 다를 수 있어요.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: '토큰 전송처럼 보이지만, 실제로는 다른 코드를 Safe의 권한으로 실행해요.',
		means:
			'함수 이름은 이름일 뿐이에요. 실행되는 것은 대상의 코드이고, 그 코드는 Safe가 가진 모든 것을 쓸 수 있어요.'
	},
	'The Safe would not execute it as signed': {
		say: '서명된 그대로라면 Safe는 이 트랜잭션을 실행하지 않아요.',
		means:
			'논스가 이미 사용된 경우 등이 그래요. 그래서 시뮬레이션하지 않았고, 일어나는 일도 보여 주지 않아요.'
	},
	"The Safe's implementation changes": {
		say: '내 Safe가 실행하는 코드를 바꿔요.',
		observer: '보낸 사람의 Safe가 실행하는 코드를 바꿔요.',
		means: '그다음부터는 Safe가 하는 모든 일을 새 코드가 정해요.'
	},
	"What the Safe's call does": {
		say: 'Elume에서는 이 Safe 트랜잭션을 몇 가지 분명한 동작으로 정리하지 못했어요.',
		means: '‘자세히’ 보기의 전체 보고서에 알려진 내용이 나와 있어요.'
	},
	'Whether the nonce is current': {
		say: '이 Safe 트랜잭션의 논스가 현재 논스인지 Elume에서 확인하지 않았어요.',
		means: '나중 논스라면, 이 서명은 나중에 쓰일 수도 있어요.'
	},
	'Who owns the Safe': {
		say: '내가 이 Safe의 소유자인지, 소유자 몇 명이 서명해야 하는지 Elume에서 확인하지 않았어요.',
		observer:
			'보낸 사람이 이 Safe의 소유자인지, 소유자 몇 명이 서명해야 하는지 Elume에서 확인하지 않았어요.',
		means: '이번에는 체인에서 이 정보를 읽지 않았어요.'
	},
	'What the delegatecall does beyond one run': {
		say: '그 코드가 다른 상황에서 무엇을 하는지는 이 시뮬레이션으로 알 수 없어요.',
		means: '시뮬레이션은 한 블록 시점의 상태에서 한 번 실행한 결과예요.'
	},
	'Who signs it': {
		say: '요청에 누가 서명하는지 적혀 있지 않아요.',
		means: '그래서 서명자가 자산의 소유자인지, 대금을 받는 쪽인지 여기서는 알 수 없어요.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: '이 서명을 확인하는 컨트랙트가 Permit2의 표준 주소에 있지 않아요.',
		means:
			'Permit2 형식을 쓰지만, 확인은 다른 주소에 맡겨요. 이 서명으로 무엇을 할 수 있는지는 그 주소의 코드가 정해요.'
	},
	'What is signed': {
		say: '정확히 무엇에 서명하는지 Elume에서 확인할 수 없었어요.',
		means:
			'내보낸 데이터에 어느 체인의 어느 Safe인지가 없어요. 소유자들이 서명하는 다이제스트는 이 두 가지를 모두 넣어 계산돼요.'
	},
	'Not compiled locally': {
		say: '컨트랙트 소스 코드를 내 브라우저에서 다시 컴파일해 확인하지 않았어요.',
		means: '소스 출처 플랫폼이 한 확인을 그대로 받아들였고, 여기서 다시 해 보지 않았어요.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `${v.args[0]}에서 제공한 인터페이스로 읽은 호출 함수예요.`,
		means:
			'인터페이스는 그 플랫폼에서 가져온 것으로, 그 플랫폼의 설명이에요. 여기서 다시 확인하지 않았어요.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `${v.args[0]}에서 제공한 인터페이스로 읽은 인자예요.`,
		means: '인자의 타입과 이름은 그 플랫폼에서 가져온 것으로, 그 플랫폼의 설명이에요.'
	},
	'Universal Router commands': {
		say: 'Uniswap 라우터 명령 목록이에요. Uniswap이 공개한 명령표로 읽었어요.',
		means: '컨트랙트가 표에 적힌 대로 명령을 실행하는지는 컨트랙트의 코드가 정해요.'
	},
	'V4 swap actions are listed by name only': {
		say: 'V4 스왑 단계는 이름만 표시돼요. 단계별 인자는 읽지 않았어요.',
		means: '각 단계가 얼마를, 누구를 위해 스왑하는지는 여기서 읽지 않았어요.'
	},
	'Run through the EntryPoint': {
		say: '이 시뮬레이션은 번들러처럼 EntryPoint를 거쳐 유저 오퍼레이션을 실행했어요.',
		means: '그래서 EntryPoint의 검증(서명, 가스비)도 함께 실행됐어요.'
	},
	'An authorization would be skipped': {
		say: '이 위임의 서명, 논스, 체인 중 맞지 않는 것이 있어요. 네트워크가 이 위임을 건너뛰어서, 아무것도 위임되지 않아요.',
		means: '네트워크는 서명, 논스, 체인이 모두 맞는 위임 서명만 적용하고, 나머지는 건너뛰어요.'
	},
	'An authorization is skipped': {
		say: '시뮬레이션에서 네트워크가 이 위임을 건너뛰었어요. 계정은 위임되지 않았어요.',
		means: '건너뛴 위임 서명은 계정의 코드를 바꾸지 않아요. 트랜잭션의 나머지 부분은 실행돼요.'
	},
	'Whether an authorization applies is not determined': {
		say: '이 위임이 효력을 가질지 Elume에서 확인할 수 없었어요.',
		means: '서명, 그 시점의 계정 논스, 체인에 달려 있는데, 여기서 모두 확인하지는 못했어요.'
	},
	'An authorization valid on every chain': {
		say: '이 위임은 모든 체인에서 유효해요.',
		means:
			'체인 ID가 0이에요. 계정의 논스만 맞으면, 같은 서명으로 어느 EVM 체인에서든 이 계정이 위임돼요.'
	},
	'An address fails its checksum': {
		say: '요청에 대소문자 체크섬이 맞지 않는 주소가 있어요.',
		means:
			'오타나 손으로 고친 경우 이렇게 될 수 있어요. 주소는 적힌 그대로 읽지만, 원래 의도한 주소인지는 알 수 없어요.'
	},
	'The account does not answer as a Safe': {
		say: '이 계정은 Safe처럼 응답하지 않아요.',
		means:
			'이 계정에 서명된 Safe 트랜잭션은 계정이 Safe(또는 Safe처럼 동작하는 계정)일 때만 실행돼요. 여기서 보여 주는 결과는 Safe라고 가정해 재현한 결과예요.'
	},
	'No approval answered': {
		say: '이 항목들이 체결하는 쪽에 승인돼 있는지 Elume에서 읽지 못했어요.',
		means: '컨트랙트가 승인 조회에 답하지 않아서, 항목을 옮길 수 있는지는 알 수 없어요.'
	},
	'No code at a listed address': {
		say: '이 주소는 Elume 목록에 있지만, 이 체인에서는 이 주소에 코드가 없어요.',
		means: '여기서는 목록에 있는 컨트랙트가 아니라서, 이름을 붙이지 않았어요.'
	},
	'Read at the latest block, not the position asked for': {
		say: '이 컨트랙트는 요청한 위치가 아니라 최신 블록 기준으로 읽었어요.',
		means:
			'요청한 블록을 읽을 수 없어서, 컨트랙트의 코드와 상태가 시뮬레이션에 쓰인 것과 다를 수 있어요.'
	},
	'The message mentions what a transaction would': {
		say: '메시지 글에 트랜잭션만 할 수 있는 일(전송, 승인)이 언급돼 있어요.',
		means:
			'메시지에 서명하는 것만으로는 아무것도 옮겨지지 않아요. 서명을 가진 쪽이 그 서명으로 무엇을 할지는 알 수 없어요.'
	},
	'The order cannot be filled yet': {
		say: '주문이 내주는 것이 Seaport(또는 그 conduit)에 승인돼 있지 않아서, 아직 체결될 수 없어요.',
		means: '내가 승인하기 전까지는 항목을 옮길 수 없어서, 지금 상태로는 주문이 체결될 수 없어요.',
		observerMeans:
			'보낸 사람이 승인하기 전까지는 항목을 옮길 수 없어서, 지금 상태로는 주문이 체결될 수 없어요.'
	},
	'What accepts this signature': {
		say: '무엇이 이 서명을 받아들이는지 Elume에서 알 수 없어요.',
		means:
			'메시지 서명은 그 서명을 넘겨받은 코드나 서비스가 확인해요. 그게 무엇인지 요청에 적혀 있지 않아요.'
	},
	'Where this signature is used': {
		say: '이 서명이 어디에서 쓰일지 Elume에서 알 수 없어요.',
		means:
			'메시지 글에 적혀 있지 않은 한, 메시지 서명은 어떤 사이트, 컨트랙트, 체인에도 묶여 있지 않아요.'
	},
	'The offerer does not own an offered item': {
		say: '서명자가 이 주문이 내주는 항목 중 하나를 갖고 있지 않아요.',
		means: '갖게 되기 전까지 그 항목은 옮길 수 없어서, 지금 상태로는 주문이 체결될 수 없어요.'
	},
	ABI: {
		say: '이 컨트랙트의 인터페이스(ABI)를 찾지 못해서, 호출을 항목별로 읽을 수 없어요.',
		means:
			'ABI에는 컨트랙트의 함수와 인자가 적혀 있어요. ABI가 없으면 함수 셀렉터 말고는 단서가 없어요.'
	},
	// 시뮬레이션
	'Fees, nonce and block': {
		say: '시뮬레이션은 네트워크 수수료를 매기지 않고, 논스도 확인하지 않아요.',
		means: '실제 트랜잭션은 가스비도 내요. 블록 시각 같은 값은 상태를 읽은 블록의 값을 써요.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'잔액, 가격, 승인 상태, 이 트랜잭션보다 앞선 트랜잭션이 모두 결과를 바꿀 수 있어요.',
		say: '블록에 포함되기 전에 체인 상태가 바뀔 수 있어서, 결과가 달라질 수 있어요.',
		means: '잔액, 가격, 승인 상태, 내 트랜잭션보다 앞선 트랜잭션이 모두 결과를 바꿀 수 있어요.'
	},
	"Events are the tokens' own account": {
		say: '여기 보이는 토큰 전송은 토큰 컨트랙트가 알린 내용이에요.',
		means: '컨트랙트는 무엇이든 알릴 수 있어요. ETH 변화는 시뮬레이션 자체에서 나온 값이에요.'
	},
	'Other events': {
		say: '이 트랜잭션은 표준 토큰 이벤트가 아닌 기록도 남겨요.',
		means: '그 기록이 무엇을 알리는지는 여기서 보여 주지 않아요.'
	},
	'Assets leave your account and nothing comes back': {
		say: '자산이 내 계정에서 나가고, 돌아오는 것은 없어요.',
		observer: '자산이 보낸 사람 계정에서 나가고, 돌아오는 것은 없어요.',
		means:
			'결제나 선물도 이렇게 보이고, 누군가 자산을 가져갈 때도 이렇게 보여요. 차이는 자산이 어디로 가느냐예요.'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: '자산이 보낸 사람 계정에서 나가고, 돌아오는 것은 없어요.',
		means:
			'결제나 선물도 이렇게 보이고, 누군가 자산을 가져갈 때도 이렇게 보여요. 차이는 자산이 어디로 가느냐예요.'
	},
	'Assets leave the Safe and nothing comes back': {
		say: '자산이 Safe에서 나가고, 돌아오는 것은 없어요.',
		means:
			'결제나 선물도 이렇게 보이고, 누군가 자산을 가져갈 때도 이렇게 보여요. 차이는 자산이 어디로 가느냐예요.'
	},
	'The simulation is incomplete': {
		say: '시뮬레이션이 끝나지 않아서 결과를 보여 주지 않아요.',
		means: 'Elume에서는 반쪽짜리 결과 대신 아무것도 보여 주지 않아요.'
	},
	'The chain could not be read': {
		say: '필요한 정보를 체인에서 읽지 못했어요.',
		means: '그래서 일부만 담긴 답은 보여 주지 않아요.'
	},
	'Whether assets move: the simulation did not run': {
		say: '시뮬레이션을 실행하지 않아서, 자산이 움직이는지는 알 수 없어요.',
		means: '요청에 네트워크가 적혀 있지 않고, 선택된 네트워크도 없어요.'
	},
	'What the request moves when it runs': {
		say: '여기 나온 것은 요청 데이터에 적힌 내용이고, 실행해서 확인한 결과가 아니에요.',
		means: '시뮬레이션으로는 이 부분을 보여 주지 않아서, 요청 데이터만 읽었어요.'
	},
	'Sends tokens': {
		say: '토큰을 다른 주소로 보내요.',
		means: '함수 셀렉터를 보고 표준 토큰 전송으로 알아봤어요.'
	},
	'Which tokens these are': {
		say: 'Elume에서 이 토큰들의 이름과 소수 자릿수를 읽지 않았어요.',
		means: '그래서 금액은 최소 단위의 원래 숫자 그대로예요.'
	}
};
