/**
 * 코어의 고정 답과 문장 형식, 한국어: 코어의 영어(`{}`는 값 자리)를 키로, 페이지에 보이는 템플릿을
 * 값으로 둬요(`{v0}`, `{v1}`… 값의 순서). 한국어 작성자의 파일(docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_KO = {
	'yes: signed and sent to the network': '예: 서명한 뒤 네트워크로 보냄',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'적혀 있지 않음: 트랜잭션 객체만으로는 보내는지 서명만 하는지 알 수 없음',
	succeeds: '성공',
	'reverts: Error("{}")': '실패: Error("{v0}")',
	none: '없음',
	'{} bytes': '{v0}바이트',
	'{}': '{v0}',
	'not set': '설정되지 않음',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'아니요: 코드에 DELEGATECALL이 없어서 자기 코드만 실행함',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967 프록시: {v0}의 코드를 실행함',
	'Safe proxy: runs the code of {}': 'Safe 프록시: {v0}의 코드를 실행함',
	'every argument of the call is shown or marked hidden by the descriptor':
		'호출의 모든 인자가 표시되거나, 표시 정의 파일에서 숨김으로 지정됨',
	'every argument of the message is shown or marked hidden by the descriptor':
		'메시지의 모든 인자가 표시되거나, 표시 정의 파일에서 숨김으로 지정됨',
	'has code': '코드 있음',
	'no code': '코드 없음',
	'{}: has code': '{v0}: 코드 있음',
	'{}: no code': '{v0}: 코드 없음',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'보내는 계정 변화 없음: 이번 실행에서 네이티브 코인 잔액도, 읽은 토큰 잔액(실행 이벤트에 나온 각 토큰)도 바뀌지 않음',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'Safe 변화 없음: 이번 실행에서 네이티브 코인 잔액도, 읽은 토큰 잔액(실행 이벤트에 나온 각 토큰)도 바뀌지 않음',
	'none: read as a transaction because it has {}': '없음: {v0} 필드가 있어서 트랜잭션으로 읽음',
	'none: read as an EIP-7702 authorization because it has {}':
		'없음: {v0} 필드가 있어서 EIP-7702 위임 서명으로 읽음',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} 보내는 계정의 {v2} 토큰에 대해 {v1} 주소의 승인 한도를 {v3} 금액으로 설정해요. 사실상 무제한이에요(최소 단위 {v4} 이상). 이후 이 주소는 한도를 다 쓰거나 승인이 철회되기 전까지 언제든 이 토큰을 옮길 수 있어요. 함수는 {v5}바이트 함수 셀렉터를 기준으로 {v6} 함수로 식별했어요. 다른 함수가 같은 셀렉터를 쓸 수도 있고, 실제 동작은 컨트랙트 코드에 따라 달라요.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume 설정에 따라 컴파일하지 않고 소스 출처의 검증 결과를 그대로 받아들여요. {v0}의 검증 결과({v1})와 ABI는 그쪽 말대로 받아들였고, 여기서 재현하지 않았어요.',
	'not on any list': '어느 목록에도 없음',
	'not checked: {} could not be loaded ({}: no list files here)':
		'확인하지 않음: {v0} 목록을 불러오지 못함({v1}: 여기에 목록 파일 없음)',
	'{} serves verified sources': '{v0}에서 검증된 소스 코드를 제공함',
	'no verified sources found': '검증된 소스 코드를 찾지 못함',
	'as {} serves it, not reproduced ({} functions)':
		'{v0}에서 제공한 그대로, 재현하지 않음(함수 {v1}개)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0}바이트, Elume RPC 서비스 응답 그대로(검증 안 됨)',
	"none, as returned by Elume's RPC service (not proven)":
		'없음, Elume RPC 서비스 응답 그대로(검증 안 됨)',
	'Deployer: {} sent the creation transaction': '배포자: {v0} 주소가 생성 트랜잭션을 보냄',
	'Age: created {} days ({} blocks) before block {}':
		'배포 시점: 블록 {v2}보다 {v0}일(블록 {v1}개) 전에 생성',
	'Code: a contract ({} bytes of code)': '코드: 컨트랙트(코드 {v0}바이트)',
	'Code: no code at this block: an account': '코드: 이 블록 기준 코드 없음(일반 계정)',
	'Nonce: {} transactions sent': '논스: 보낸 트랜잭션 {v0}건',
	'Native balance: {} wei': '네이티브 코인 잔액: {v0} wei',
	'Name: {}': '이름: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus가 이 주소에 설정한 플래그 필드 없음',
	'Name not known: Blockscout gives it no name': '이름 확인되지 않음: Blockscout에 이름이 없음',
	'Name not known: Blockscout: HTTP {}': '이름 확인되지 않음: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'이름 확인되지 않음: Blockscout: 제시간에 응답 없음',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'배포자 {v0}: 이름 확인되지 않음: Blockscout에 이름이 없음',
	"Transactions: {} or more (Blockscout's first page)":
		'트랜잭션: {v0}건 이상(Blockscout 첫 페이지 기준)',
	'answered ({})': '응답함({v0})',
	'Token holdings: no ERC-20 tokens': '보유 토큰: ERC-20 토큰 없음',
	'First transaction: {} in block {} ({})': '첫 트랜잭션: {v0} (블록 {v1}, {v2})'
} satisfies ValueTemplates;
