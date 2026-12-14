/**
 * 핵심 메시지(report): 요청이 어떤 형태로 읽혔는지, 요청 자체의 값과 메모, EIP-7702 위임 튜플이 적용되지
 * 않는 이유예요. `KO`(`../ko.ts`)에 합쳐져요. 이 파일은 한국어 작성자만 고쳐요(docs/locales.md).
 *
 * `Tuple*`은 `{why}` 자리에 들어가는 명사형 개조식이에요.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_REPORT = {
	EnvelopeReadAsTransaction: '없음: {fields} 필드가 있어 트랜잭션으로 읽음',
	EnvelopeReadAsTypedData: '없음: {fields} 필드가 있어 EIP-712 구조화 데이터로 읽음',
	EnvelopeReadAsUserOperation: '없음: {fields} 필드가 있어 ERC-4337 유저 오퍼레이션으로 읽음',
	EnvelopeReadAsSafeExport:
		'없음: {fields} 필드가 있어 Safe 트랜잭션(Safe 인터페이스에서 내보낸 형식)으로 읽음',
	EnvelopeReadAsAuthorization: '없음: {fields} 필드가 있어 EIP-7702 위임 서명으로 읽음',
	EnvelopeReadAsAuthorizationList:
		'없음: {fields} 필드가 있어 위임 서명 하나로 된 EIP-7702 위임 서명 목록으로 읽음',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: '설정 안 됨',
	ByteCount: '{n}바이트',
	ByteCountSelector: '{bytes}(셀렉터 {selector})',
	BroadcastNotStated: '명시되지 않음: 트랜잭션 객체만으로는 보낼지 서명만 할지 알 수 없음',
	BroadcastYes: '예: 서명하고 네트워크로 보냄',
	BroadcastNo: '아니요: 서명만 함. 서명을 받은 쪽이 나중에 보낼 수 있음',
	ToNoRecipient: '없음(받는 주소 필드가 없음)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '체인 네이티브 코인 {amount}(소수점 18자리)',
	TxTypeNotStated: '타입도, 타입별 필드도 없어요. 지갑이 정해요.',
	TxTypeFromGasPrice: '“type” 필드에서, 그 필드가 없으면 “gasPrice” 필드로 정했어요.',
	TxTypeFromAccessList: '“type” 필드에서, 그 필드가 없으면 “accessList” 필드로 정했어요.',
	TxTypeFromFeeFields: '“type” 필드에서, 그 필드가 없으면 EIP-1559 수수료 필드로 정했어요.',
	TxTypeFromBlobFields: '“type” 필드에서, 그 필드가 없으면 블롭 필드로 정했어요.',
	TxTypeFromAuthorizationList: '“type” 필드에서, 그 필드가 없으면 위임 서명 목록으로 정했어요.',
	CallSummary: '받는 주소 {to} · 금액 {value} · 호출 데이터 {calldata}',
	TypedDataFlatV1: '타입이 지정된 값의 단순 목록(v1)',
	SignerNotStated: '명시되지 않음',
	ContentUtf8Text: 'UTF-8 텍스트',
	ContentBytesNotText: '읽을 수 있는 텍스트가 아닌 바이트, {bytes}',
	TupleUnsigned: '없음: 튜플이 아직 서명되지 않음',
	SignatureIsAnothers:
		'튜플의 서명을 복원하면, 서명을 요청받은 계정이 아닌 다른 주소가 나와요: {who}. 이 서명은 그 주소의 계정을 위임해요.',
	SignedAuthorizationDoes:
		'서명하면 이 튜플은 이를 가진 누구나 EIP-7702 트랜잭션(타입 4)에 넣을 수 있는 권한이 돼요. 그 트랜잭션은 어느 계정이 보내도 돼요. 그러면 프로토콜이 서명자 계정의 코드를 위임 대상의 코드로 설정하고, 다른 위임 서명이 이를 대체할 때까지 그 코드가 계정의 모든 자산을 제어해요.',
	WhatAcceptsSignature:
		'메시지 서명은 그 서명을 건네받은 코드나 서비스가 확인해요. 요청에는 그곳이 어디인지 나와 있지 않아서, 이 서명이 무엇으로 받아들여질지는 확인할 수 없어요.',
	WhereSignatureUsed:
		'메시지 본문에 적혀 있지 않은 한, 메시지 서명은 특정 사이트, 컨트랙트, 체인에 묶이지 않아요. 어디에 쓰일지는 요청만으로 확인할 수 없어요.',
	SubmittedNotStated: '명시되지 않음: 오퍼레이션만 따로 붙여 넣음',
	SubmittedToBundler: 'eth_sendUserOperation(번들러 RPC)',
	SubmittedAsTypedData: '오퍼레이션에 대한 EIP-712 서명',
	TreatedAsUserOperation:
		'기본 타입 {primary}: ERC-4337 오퍼레이션에 쓰이는 알려진 서명 형식이에요(EntryPoint v0.8 이상, 또는 Safe의 4337 모듈). 그래서 이 오퍼레이션이 할 일을 기준으로 분류했어요. 이 분류는 타입의 이름과 필드만을 근거로 해요.',
	DeploysAccountYes: '예(initCode / factory가 설정됨)',
	DeploysAccountEip7702:
		'아니요: initCode가 EIP-7702 표시(EntryPoint v0.8 이상)이므로 sender 계정은 EIP-7702 계정임',
	DeploysAccountNo: '아니요',
	FactoryChoosesAccount:
		'EntryPoint는 factory를 호출하고, 여기 적힌 sender 계정을 정확히 만들도록 요구해요. 실제로 그렇게 하는지는 factory의 코드에 달려 있고, 아래 시뮬레이션에서 그 코드를 실행해요.',
	EntryPointCanonical:
		'이 주소는 정식 EntryPoint 배포 주소와 같아요. 이 체인의 이 주소에 있는 컨트랙트가 실제로 그 배포인지는 확인하지 않았어요.',
	EntryPointUnrecognized:
		'{address} 주소는 정식 EntryPoint 배포(v0.6~v0.9) 중 하나가 아니에요. 여기서 식별되지 않은 코드가 이 오퍼레이션을 검증하게 돼요.',
	EntryPointNotStated: '요청에 EntryPoint가 나와 있지 않아서 버전을 알 수 없어요.',
	AccountCallInterpretedByCode:
		'callData는 스마트 계정의 코드가 해석하고, 그 방식은 계정 구현마다 달라요. ERC-7730 레지스트리에 그 계정에 대한 설명이 있을 때만 아래에 표시해요.',
	BadChecksum:
		'주소 {n}개가 대소문자가 섞인 형태로 적혀 있지만 EIP-55 체크섬과 맞지 않아요: {addresses}. 오타가 있거나 손으로 고치면 이렇게 될 수 있어요. 주소는 16진수 숫자로 읽었고, 의도한 주소가 맞는지는 알 수 없어요.',
	DuplicateKeys:
		'구조화 데이터 JSON의 한 객체 안에서 키 {n}개가 두 번씩 나와요: {keys}. 파서는 둘 중 하나만 남기는데(대부분 마지막 것이고, 여기서도 마찬가지예요), 그래서 페이지에 보이는 내용과 지갑이 서명하는 내용이 다를 수 있어요.',
	HiddenCharacters:
		'본문에 다음 문자가 있어요: {points}. 보이지 않거나 글자 표시 방향을 뒤집는 문자라서, 화면에 보이는 내용과 서명되는 내용이 다를 수 있어요.',
	NoteParamsSwapped:
		'서명자 주소와 데이터의 순서가 메서드 명세와 반대예요. 지갑은 이 순서도 받아들이지만, 명세에서는 반대 순서로 정해져 있어요.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1은 서명을 특정 앱, 컨트랙트, 체인에 묶지 않아요. 이 필드를 받아들이는 곳이라면 어디서든 이 서명도 받아들여요.',
	NoteDomainWithoutChainId: '서명이 특정 체인에 묶이지 않아서, 다른 체인에서 다시 쓰일 수 있어요.',
	NoteLooksLikeHash:
		'서명할 32바이트를 읽을 수 없어요. 해시라면 트랜잭션을 포함해 무엇의 해시든 될 수 있어요.',
	NoteBlindSigning:
		'eth_sign은 요청만으로는 의미를 보여 줄 수 없는 32바이트에 서명하게 해요. JSON-RPC 명세와 geth는 서명하기 전에 "\\x19Ethereum Signed Message:\\n32"를 앞에 붙이지만, 어떤 지갑은 바이트를 그대로 서명하고, 그렇게 서명한 원시 해시는 트랜잭션의 해시일 수도 있어요. 이 지갑이 둘 중 어느 방식인지, 그 바이트가 무엇을 허락하는지는 요청만으로 확인할 수 없어요.',
	NoteDelegatesAccount:
		'이 트랜잭션에는 EIP-7702 위임 서명이 들어 있어요. 프로토콜이 위임 서명을 적용할 때마다 그 서명자의 계정 코드를 목록에 있는 컨트랙트의 코드로 설정하고, 그 뒤로는 그 컨트랙트가 그 계정의 모든 자산을 제어해요. 각 위임 서명이 적용되는지는 항목마다 따로 적었어요.',
	AuthorizationNWouldBeSkipped:
		'위임 서명 {n}번은 프로토콜에서 건너뛰어요: {why}. 이 위임 서명으로는 위임이 일어나지 않아요.',
	AuthorizationWouldBeSkipped:
		'이 위임 서명은 프로토콜에서 건너뛰어요: {why}. 이 위임 서명으로는 위임이 일어나지 않아요.',
	AuthorizationNUndetermined: '위임 서명 {n}번: {why}.',
	AuthorizationUndetermined: '{why}.',
	TupleParityNot01: 'y parity가 0이나 1이 아님(값: {parity})',
	TupleHighS: 's 값이 곡선 차수의 위쪽 절반에 있음(EIP-7702에서 거부함, EIP-2)',
	TupleRsOutOfRange: 'r 또는 s가 0이거나 곡선 차수보다 작지 않음',
	TupleParityInvalid: 'y parity가 0이나 1이 아님',
	TupleNoKey: '서명에서 어떤 키도 복원되지 않음',
	TupleIncomplete: '서명이 불완전함(r, s, yParity가 모두 있어야 함)',
	TupleRsTooLong: 'r 또는 s가 32바이트를 넘음',
	TupleAddressInvalid: '주소가 올바른 주소 형식이 아님',
	TupleNoNonce: '서명에 포함되는 논스가 요청에 나와 있지 않아서, 누가 서명했는지 복원할 수 없음',
	TupleNonceTooLarge: '논스가 64비트를 넘음',
	TupleNonceMax: '논스가 2^64 − 1이며, EIP-7702에서 거부함',
	TupleNoChainId:
		'서명에 포함되는 chainId가 요청에 나와 있지 않아서, 누가 서명했는지 복원할 수 없음',
	TupleOtherChain: '체인 ID {signed}용으로 서명됐지만, 트랜잭션은 체인 ID {tx}용임',
	TupleChainUnnamed: '체인 ID {signed}용으로 서명됐지만, 트랜잭션에 체인이 지정되지 않음',
	AuthorizationDelegateOnEvery: '모든 체인(체인 ID 0)에서 {address} 주소에 위임',
	AuthorizationDelegateOnChain: '체인 ID {id}에서 {address} 주소에 위임',
	AuthorizationDelegateOnUnstated: '명시되지 않은 체인에서 {address} 주소에 위임',
	AuthorizationClearOnEvery: '모든 체인(체인 ID 0)에서 계정의 위임 해제(제로 주소)',
	AuthorizationClearOnChain: '체인 ID {id}에서 계정의 위임 해제(제로 주소)',
	AuthorizationClearOnUnstated: '명시되지 않은 체인에서 계정의 위임 해제(제로 주소)',
	TupleNonceNotCurrent:
		'서명된 논스: {signed}, 블록 {block} 기준 계정의 논스: {current} — {sender|true:이 트랜잭션은 그 계정이 직접 보내므로 튜플에 필요한 값: {need}|false:튜플에 필요한 값: {need}}',
	SiweAccountNotSigner:
		'메시지에 적힌 로그인 계정: {account}. 요청이 서명을 요구하는 계정: {signer}. 서명은 이 계정의 것이 되고, 다른 계정을 적은 메시지에 대한 서명이 돼요.',
	NoCodeSoNoGrant:
		'블록 {block}에서 호출된 주소에 코드가 없어서, 이 호출은 그곳에서 아무것도 실행하지 않고 아무것도 승인하거나 옮기지 않아요. 데이터가 가리키는 함수로 읽으면 다음과 같아요: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;
