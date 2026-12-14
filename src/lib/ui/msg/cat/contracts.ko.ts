/**
 * 핵심 메시지(contracts): 코드 읽기, 소스 코드 확인, 로컬 컴파일, 프록시, 시그니처 조회를 말하는 문장이에요.
 * `KO`(`../ko.ts`)에 합쳐져요. 이 파일은 한국어 작성자만 고쳐요(docs/locales.md).
 *
 * RPC 이름(`RpcName*`)은 명사구예요: 「내 RPC(host)」「Elume RPC 서비스」. 부모 문장은 「{rpc}에서 돌려준 값」
 * 「{rpc}의 응답」처럼 바뀌지 않는 조사만 붙여요. 이유(`reason`)로 들어가는 문구는 명사형 개조식이에요.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_CONTRACTS = {
	ValueNone: '없음',
	ValueUnknown: '알 수 없음',
	ItemList: '{items}',
	RpcNameUser: '내 RPC({host})',
	RpcNamePrivate: 'Elume RPC 서비스',
	RpcNamePublic: '공개 RPC({host})',
	RpcAttemptError: '{rpc}: 오류 {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: '체인 ID {chain}에 쓸 수 있는 RPC를 알지 못함: RPC를 추가해 주세요',
	LatestBlockReadDropped: '최신 블록 조회가 중단됨',
	NoRpcAnswered: '응답한 RPC가 없음',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: '트랜잭션이 블록에 포함되지 않음',
	PinTxInGenesis: '트랜잭션이 제네시스 블록에 있음',
	PinNoBlock: '노드가 블록을 돌려주지 않음',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode가 문자열을 돌려주지 않음',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes}바이트, {rpc}에서 돌려준 값(검증 안 됨)',
	BytecodeNone: '없음, {rpc}에서 돌려준 값(검증 안 됨)',
	DelegationRunsCodeOf:
		'계정이 {delegate}의 코드를 실행함: {bytes}바이트, {rpc}에서 돌려준 값(검증 안 됨)',
	CheckedThroughDelegate:
		'아래 소스 코드와 ABI는 위임 대상의 것이에요. 계정은 나중에 위임을 바꿀 수 있어요. 여기서는 지금 상태를 기준으로 설명해요.',
	CodeNotReadByAnyRpc:
		'코드를 돌려준 RPC가 없어서({attempts}) 비교할 수 있는 것이 없었어요. 이 체인의 RPC를 추가하면 확인할 수 있어요.',
	LocalCompileExact:
		'브라우저의 solc {version} 컴파일러로 체인의 코드를 재현함: 메타데이터까지 정확히 일치',
	LocalCompilePartial:
		'브라우저의 solc {version} 컴파일러로 체인의 코드를 재현함: 메타데이터를 빼고 일치',
	FilledLibraryAddresses: '라이브러리 주소 {addresses}',
	FilledImmutables: 'immutable 값 {n}개',
	FilledMetadataSections:
		'메타데이터 구간 {n}개(다른 컨트랙트를 포함하고 있어 두 번째 컴파일로 위치를 찾음)',
	PartialMatchSourcesMayDiffer:
		'코드는 같지만, 코드를 바꾸지 않는 부분(주석, 이름, 파일 구성)에서는 소스 코드가 실제로 배포된 것과 다를 수 있어요.',
	SourcesDoNotReproduce:
		'{channel}에서는 이 소스 코드가 검증됐다고 하지만, 브라우저의 solc {version} 컴파일러로 컴파일하면 다른 코드가 나와요({reason}). 그래서 이 ABI는 주장일 뿐이에요.',
	SourcesDoNotReproduceNoChannel:
		'소스 출처에서는 이 소스 코드가 검증됐다고 하지만, 브라우저의 solc {version} 컴파일러로 컴파일하면 다른 코드가 나와요({reason}). 그래서 이 ABI는 주장일 뿐이에요.',
	SourcesNotCompiled:
		'여기서 소스 코드를 컴파일하지 못했어요: {reason}. {channel}에서 제공한 ABI는 주장일 뿐이에요.',
	SourcesNotCompiledNoChannel:
		'여기서 소스 코드를 컴파일하지 못했어요: {reason}. 소스 출처에서 제공한 ABI는 주장일 뿐이에요.',
	NotCompiledTakenOnWord:
		'{reason}: {channel}의 검증 결과({claim})와 ABI는 그 출처에서 밝힌 그대로 받아들인 것이고, 여기서 재현하지 않았어요.',
	AbiFromLocalCompile: '로컬 컴파일 결과(함수 {n}개)',
	AbiAsChannelServes: '{channel}에서 제공한 그대로, 재현하지 않음(함수 {n}개)',
	AbiAsTheChannelServes: '소스 출처에서 제공한 그대로, 재현하지 않음(함수 {n}개)',
	CompileUnavailable: '브라우저에서 solc를 실행하지 못함: {reason}',
	CompileSecondFailed: '포함된 메타데이터의 위치를 찾는 두 번째 컴파일이 실패함: {reason}',
	CompileNoSources: 'standard JSON 입력에 소스가 없음',
	CompileInputNotObject: 'standard JSON 입력이 객체가 아님',
	CompileSettingsNotObject: 'standard JSON 설정이 객체가 아님',
	CompileOutputNotJson: '컴파일러 출력이 JSON이 아님',
	CompileOutputNotObject: '컴파일러 출력이 객체가 아님',
	CompileReportedErrors: '컴파일러가 오류를 보고함: {errors}',
	CompileOutputNoContracts: '컴파일러 출력에 컨트랙트가 없음',
	CompileOutputNoContract: '컴파일러 출력에 {name} 컨트랙트가 없음',
	CompileNoDeployedBytecode: '출력에 {name} 컨트랙트의 배포 바이트코드가 없음',
	CompileNoBytecodeObject: '{name} 컨트랙트에 바이트코드 객체가 없음',
	CompileReferenceListUnreadable: '참조 목록을 읽을 수 없음',
	CompileSourcesNotInput: '소스 출처의 소스 코드로 컴파일러 입력을 만들 수 없음',
	CompileEditedOtherMetadata: '수정한 컴파일의 메타데이터 구간이 다름',
	MismatchLength: '다시 컴파일한 코드는 {compiled}바이트, 체인의 코드는 {on_chain}바이트',
	MismatchBytes: '다시 컴파일한 코드가 체인의 코드와 다름',
	MismatchBadOutput: '컴파일러 출력을 쓸 수 없음: {reason}',
	BadOutputLibraryNot20: '라이브러리 참조가 20바이트가 아님',
	BadOutputOutsideCode: '참조가 코드 범위 밖을 가리킴',
	BadOutputTruncatedPlaceholder: '라이브러리 자리 표시자가 잘려 있음',
	BadOutputNotHex: '바이트코드가 16진수가 아님',
	GetCodeNotHex: 'eth_getCode가 16진수 바이트를 돌려주지 않음',
	NotAttemptedTrustChannel: '설정에 따라 컴파일하지 않고 소스 출처의 검증 결과를 그대로 받아들임',
	NotAttemptedNotSolidity: '로컬에서는 Solidity 소스 코드만 컴파일함',
	NotAttemptedNotRelease: '컴파일러가 Solidity 정식 릴리스 빌드가 아님',
	NotAttemptedNoCode: '체인의 코드를 읽지 못해 비교할 대상이 없음',
	ProxyNoDelegatecall: '아님: 코드에 DELEGATECALL이 없어 자기 코드만 실행함',
	ProxyUnrecognized:
		'이 코드는 호출을 위임할 수 있지만, 표준 프록시 구조(EIP-1167, EIP-7511, EIP-1967, EIP-1967 beacon, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897) 중 일치하는 것이 없어요. 커스텀 프록시나 라이브러리에 위임하는 코드가 이렇게 보여요. 위임 호출이 어디로 이어지는지는 여기서 따라가지 않아요(실행 중에 일어난 위임 호출은 시뮬레이션에 나와요).',
	ProxyNotRead: '프록시인지 읽지 못했어요: {reason}.',
	ProxyRunsCodeOf: '{kind}: {implementation}의 코드를 실행함',
	ProxyKindBeacon: 'EIP-1967 비콘 프록시(비콘 {beacon})',
	ProxyDiamondFacet: 'EIP-2535 다이아몬드: {selector}에 해당하는 facet은 {implementation}',
	ProxyDiamondFacetThisCall: 'EIP-2535 다이아몬드: 이 호출에 해당하는 facet은 {implementation}',
	ProxyEvidenceEmbedded: '프록시 코드 안에 주소가 들어 있음',
	ProxyEvidenceSlot: '스토리지 슬롯 {name}({value}…), {rpc}에서 돌려준 값(검증 안 됨)',
	ProxyEvidenceBeacon: '{slot}, 그다음 비콘 {beacon}의 implementation()',
	ProxyEvidenceFacet: '다이아몬드의 facetAddress({selector}), {rpc}에서 돌려준 값(검증 안 됨)',
	ProxyEvidenceGetter: '컨트랙트 자체의 {getter} 응답, {rpc}에서 돌려준 값(검증 안 됨)',
	ProxyBeaconNoImplementation: '비콘 {beacon}에서 implementation()을 돌려주지 않음',
	ProxyCodeNotRead: '체인의 코드를 읽지 못함',
	UpgradeableProxyAtBlock:
		'프록시는 실행할 코드의 주소(구현 컨트랙트)를 저장해요. 그래서 프록시를 제어하는 쪽은 언제든 다른 코드를 가리키도록 바꿀 수 있어요. 아래 내용은 읽은 블록 시점의 상태예요.',
	UpgradeableProxyNow:
		'프록시는 실행할 코드의 주소(구현 컨트랙트)를 저장해요. 그래서 프록시를 제어하는 쪽은 언제든 다른 코드를 가리키도록 바꿀 수 있어요. 아래 내용은 지금 상태예요.',
	ProxyDetectionAgrees: '일치({kind})',
	NoVerifiedSourcesFound:
		'응답한 소스 출처 중 이 코드의 소스 코드가 있는 곳이 없어서, 이 코드가 무엇을 하는지 읽을 수 없어요.',
	NoVerifiedSourcesSomeNotAsked:
		'응답한 소스 출처 중 이 코드의 소스 코드가 있는 곳이 없어서, 이 코드가 무엇을 하는지 읽을 수 없어요. 물어보지 못한 소스 출처도 있어요: {channels}.',
	ChannelNoAnswerBecause: '{channel}({reason})',
	NoSourceChannelForChain: '이 체인을 다루는 소스 출처가 없어요.',
	NoChannelUsableAnswer:
		'쓸 수 있는 응답을 준 소스 출처가 없어요: {channels}. 검증된 소스 코드가 있는지는 알 수 없어요.',
	ChannelRateLimited: '요청 한도 초과',
	ChannelAnswerUnreadable: '읽을 수 없는 응답',
	ChannelInstanceRefused: '인스턴스가 요청을 거부함',
	ChannelNoAnswer: '응답 없음',
	CalledFunctionCandidates:
		'4byte.sourcify.dev 시그니처 데이터베이스의 후보: {list}. 각 후보의 해시는 셀렉터 {selector}에 해당해요(여기서 확인함). 하지만 서로 다른 함수가 같은 셀렉터를 가질 수 있고, 이 컨트랙트가 그중 어느 함수와 연결되는지 뒷받침하는 근거는 없어요.',
	SignatureSeenVerified: '{signature}(검증된 컨트랙트에서 쓰인 적 있음)',
	FourByteKnowsNone: '4byte.sourcify.dev에 이 셀렉터의 시그니처가 없음',
	FourByteNotAsked: '4byte.sourcify.dev에 물어보지 못함: {reason}',
	FunctionNoVerifiedSources: '검증된 소스 코드 없음',
	FunctionNoCodeAtAddress: '이 주소에 컨트랙트 코드가 없음',
	ReadAtLatestNotPosition:
		'요청한 위치의 블록을 읽지 못해서({reason}) 이 컨트랙트의 코드, 슬롯, 호출은 최신 블록 기준으로 읽었어요. 시뮬레이션이 실행되는 상태와 다를 수 있어요.',
	NoCodeAtListedAddress:
		'Elume 자체 목록에는 이 주소가 {name} 컨트랙트로 올라 있지만, 이 체인에서는 이 주소에 코드가 없어요. 여기서는 그 컨트랙트가 아니므로 프로토콜 이름을 붙이지 않았어요.',
	CodeOnFile: '여기 있는 코드는 공개된 {name} 코드와 같음(해시 {hash}, 기록된 해시와 일치)',
	CodeNotTheOneOnFile:
		'Elume 자체 목록에는 이 주소가 {name} 컨트랙트로 올라 있지만, 여기 있는 코드의 해시({hash})가 기록된 해시({expected})와 달라요. 이 체인에서 Elume에 기록된 그 컨트랙트의 코드가 아니에요.',
	ImplementationHasNoCode:
		'프록시가 가리키는 {implementation} 주소에는 코드가 없어요. 프록시를 호출해도 아무 일도 일어나지 않거나 실패해요.',
	StepReadingCode: '체인의 코드를 읽는 중…',
	StepAskingChannel: '{channel}에 검증된 소스 코드를 요청하는 중…',
	StepAskingChannelImplementation: '{channel}에 구현 컨트랙트의 검증된 소스 코드를 요청하는 중…',
	StepCompiling: '{contract} 컨트랙트 컴파일 중({channel} 소스 코드, 브라우저 solc {version})…',
	StepCompilingImplementation:
		'구현 컨트랙트 {contract} 컴파일 중({channel} 소스 코드, 브라우저 solc {version})…',
	StepResolvingProxy: '프록시인지 확인하는 중…',
	StepReadingImplementation: '구현 컨트랙트의 코드를 읽는 중…',
	StepLookingUpSignature: '4byte.sourcify.dev에서 셀렉터를 찾는 중…'
} satisfies Partial<Record<MsgKey, Template>>;
