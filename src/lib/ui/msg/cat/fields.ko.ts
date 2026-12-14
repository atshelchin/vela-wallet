/**
 * 핵심 메시지(fields): 상태를 읽은 시점, 디코딩한 이름의 출처, 소스 코드를 확인하지 않은 이유, 목록의 메모,
 * 다이제스트가 다루는 범위예요. `KO`(`../ko.ts`)에 합쳐져요. 이 파일은 한국어 작성자만 고쳐요
 * (docs/locales.md).
 *
 * `StatePos*`는 명사구예요. 부모 문장의 「{on} 기준」 자리에 들어가므로 명사(「상태」, 괄호)로 끝나요.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_FIELDS = {
	StatePosFirst: '블록 {block}의 첫 트랜잭션(인덱스 0) 직전: 블록 {parent} 이후 상태({hash})',
	StatePosApplied:
		'블록 {block}의 {nth} 트랜잭션(인덱스 {index}) 직전: 블록 {parent} 이후 상태({hash})에 이 블록의 앞선 트랜잭션 {index}건을 반영한 상태',
	StatePosNotApplied:
		'블록 {block}의 앞선 트랜잭션 {index}건을 반영하지 않은, 블록 {parent} 이후 상태({hash}; {nth} 트랜잭션, 인덱스 {index})',
	StatePosRunIn: '블록 {block}에서 실행한, 블록 {parent} 이후 상태({hash})',
	StatePosAfter: '블록 {parent} 이후 상태({hash})',
	AbiNamesReproduced:
		'함수 이름과 인자 이름은 {channel}에서 가져와 여기서 컴파일하고 체인의 코드와 일치를 확인한 소스 코드의 ABI에서 나왔어요. Clear Signing 표시 정의 파일에서 나온 것이 아니에요.',
	AbiNamesReproducedVia:
		'함수 이름과 인자 이름은 {channel}에서 가져와 여기서 컴파일하고 체인의 코드와 일치를 확인한 소스 코드의 ABI(구현 컨트랙트 {implementation}의 ABI)에서 나왔어요. Clear Signing 표시 정의 파일에서 나온 것이 아니에요.',
	AbiNamesChannel:
		'함수 이름과 인자 이름은 {channel}에서 제공한 ABI에서 나왔어요. 여기서 컴파일하지 않고 그 출처에서 밝힌 그대로 받아들였고, Clear Signing 표시 정의 파일에서 나온 것도 아니에요.',
	AbiNamesChannelVia:
		'함수 이름과 인자 이름은 {channel}에서 제공한 ABI(구현 컨트랙트 {implementation}의 ABI)에서 나왔어요. 여기서 컴파일하지 않고 그 출처에서 밝힌 그대로 받아들였고, Clear Signing 표시 정의 파일에서 나온 것도 아니에요.',
	AbiTypesFromDatabase:
		'함수의 타입은 시그니처 데이터베이스(4byte)에서 셀렉터로 찾은 항목에서 나왔어요. 인자 이름은 없고, 다른 함수가 같은 셀렉터를 가질 수 있어요.',
	AbiFromListedCode:
		'함수는 Elume 목록에 있는 컨트랙트의 공개된 시그니처에서 나왔어요. 여기 있는 코드는 그 컨트랙트로 기록된 코드와 같아요.',
	AbiNotDecodedBecause: '호출을 디코딩하지 않았어요: {why}.',
	NotDecodedCheckRunning: '컨트랙트 확인이 아직 진행 중',
	NotDecodedNoChain: '컨트랙트를 조회할 체인이 없음',
	NotCheckedNoChain: '조회할 체인이 없음',
	SourcesNotCheckedBecause: '소스 코드 확인 안 함: {why}',
	NotCheckedNoCode: '주소에 코드가 없음',
	NotCheckedUnreadable: '코드를 읽지 못함',
	NotCheckedDelegated:
		'{delegate} 주소에 위임된 계정(코드가 위임 지정자 0xef0100…)이라서 위임 대상의 소스 코드는 그 주소의 카드에 있음',
	NoDescriptorNoCode:
		'읽은 블록에서 이 주소에 코드가 없음: 실행되는 함수가 없으므로 호출을 읽는 표시 정의 파일도 없음',
	NoDescriptorNoneRegistered: '이 컨트랙트에 등록된 표시 정의 파일이 없음',
	ReportScope:
		'이 보고서는 요청을 분류할 뿐, 안전한지 판단하지 않아요. 어떤 종류의 서명을 요청하는지, 요청에 글자 그대로 무엇이 들어 있는지, 호출되는 코드의 소스 코드와 ABI가 어디서 왔는지, 그 ABI로 읽은 호출 인자가 무엇인지, 레지스트리에 ERC-7730 표시 정의 파일이 있으면 그 파일이 요청을 어떻게 설명하는지, 시뮬레이션할 수 있으면 현재 상태에서 실행했을 때 무엇이 바뀌는지를 확인해요. 시뮬레이션은 실행한 블록의 상태를 보여 줄 뿐, 요청이 실제로 처리될 때의 체인 상태를 보여 주지는 않아요. 그래서 잠재적 위험 목록이 비어 있어도 요청이 안전하다는 뜻은 아니에요.',
	ListLicenceNoneStated: '밝힌 라이선스 없음',
	ListLicenceNotStated: '명시되지 않음',
	ListNoteFileNoLicence: '목록 파일에 라이선스가 명시되어 있지 않음',
	ListNoteRepoNoLicence: '저장소에 라이선스가 명시되어 있지 않음',
	ListNoteOfacNightly: '미국 재무부 목록에서 매일 밤 생성함',
	ListNoteFrozenSince: '{month}부터 주소 파일이 갱신되지 않음',
	ListNoteUserAdded: '내 설정에서 추가함',
	ListNoneEnabled: '켜 둔 목록이 없음',
	ListsNoneOfLoaded: '불러온 목록 어디에도 없음; 확인하지 않은 목록: {missing}',
	ListCouldNotLoad: '{title} 목록을 불러오지 못함({why})',
	BasisTheChannel: '소스 출처',
	BasisCanonicalAddress:
		'요청에서 읽은 도메인의 검증 컨트랙트 주소가 {name}의 정식 주소와 같음(Elume 목록 기준; 이 체인의 이 주소에 있는 컨트랙트가 실제로 {name} 컨트랙트인지는 여기서 확인하지 않음)',
	BasisSafeTargetCode:
		'체인에서 읽은 대상의 코드를 여기서 해시해 Safe가 공개한 배포 목록에서 찾음(safe-deployments, 각 항목은 메인넷과 대조함); 호출의 operation은 서명할 메시지에서 읽음',
	BasisPrecompileTable:
		'Elume의 네트워크별 규칙 표(simulate/chains.rs): 그 표에 있는 네트워크 최신 포크의 프리컴파일; 이더리움 프리컴파일은 실행 명세(execution specs)에서 그 포크 기준으로 가져오고(0x01–0x0a, EIP-2537의 BLS12-381 0x0b–0x11, P256VERIFY 0x100), 네트워크 자체의 변경을 반영함; 표에 없는 네트워크에서는 원래의 9개만',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization: '위임 서명({delegate} 주소에 위임, 체인 ID {chain}, 논스 {nonce})',
	CoversUserOperation: '유저 오퍼레이션(체인 ID {chain}의 EntryPoint {entry_point} 기준)',
	DigestGapNoCalldata:
		'호출에 호출 데이터가 없음(단순 금액 전송): ERC-8213의 Calldata Digest는 호출 데이터가 있을 때만 정의됨',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'uint{bits} 최댓값',
	ArgBytes: '{n}바이트',
	ArgBytesMaybeCall:
		'{n}바이트; 함수 셀렉터일 수 있는 {selector} 값으로 시작함: 호출일 수 있지만 여기서 디코딩하지 않음',
	ArgBytesReadBelow: '{n}바이트; 아래에서 읽음',
	SchemaRouterPlan: 'Universal Router 실행 계획: 명령을 순서대로 실행해요',
	ItemParts: '{parts}',
	ItemCallTo: '호출 대상: {target}',
	ItemDelegatecallTo: 'delegatecall 대상: {target}',
	ItemStaticcallTo: 'staticcall 대상: {target}',
	ItemTheContractItself: '이 컨트랙트 자신',
	ItemValueWei: '금액 {wei} wei',
	ItemNoCalldata: '호출 데이터 없음: 단순 금액 전송',
	ItemCalldataTooShort: '호출 데이터 {n}바이트: 함수를 가리키기에는 너무 짧음',
	ItemCallsSeeSection: '셀렉터 {selector} 호출; “{section} › 호출 {n}” 항목 참고',
	ItemMayFail: '실패해도 나머지 호출은 되돌려지지 않음',
	ItemInputDecoded: '입력을 이 명령의 형식대로 디코딩함',
	ItemSubPlan: '명령 {n}개로 된 하위 계획({number}.n 번호로 표시)',
	ItemV4Actions: 'V4 단계: {actions}',
	ItemPositionManagerCall: '라우터가 자신의 포지션 매니저에 보내는 호출 데이터, 함수 {selector}',
	ItemPositionManagerData: '라우터가 자신의 포지션 매니저에 보내는 호출 데이터',
	ItemNotInterpreted: '해석하지 않음',
	ItemDoesNotDecode: '입력이 디코딩되지 않음',
	RowWarnAddressName: '주소 이름을 확인하지 못함',
	RowWarnToken: '토큰을 확인하지 못함',
	RowWarnChain: '체인 정보를 확인하지 못함',
	RowWarnTimestamp: '타임스탬프 값을 해석하지 못함',
	RowWarnNftCollection: 'NFT 컬렉션 이름을 확인하지 못함',
	RowWarnBlockTimestamp: '블록 타임스탬프를 확인하지 못함',
	UntilAllowanceSpentOrRevoked: '승인 한도를 다 쓰거나 철회하기 전까지',
	UntilRevoked: '철회하기 전까지',
	UntilSpentOrRevoked: '다 쓰거나 철회하기 전까지',
	UntilAllowanceDoesNotExpire: '승인 자체에는 만료 기한이 없음',
	UntilAnyTime: '언제든지',
	UntilNowAndLater: '지금도, 앞으로도',
	UntilRevokedBy:
		'{whose|AccountYours:철회하기 전까지|AccountTheSenders:보낸 사람이 철회하기 전까지|other:Safe가 철회하기 전까지}',
	ExplorerNotKnown: 'Elume에서 이 체인의 블록 탐색기를 알지 못함',
	NotStated: '명시되지 않음',
	ChainSkippedFormat: 'Elume에서 해석하는 형식이 아니거나, 다이제스트를 계산하지 못함',
	ChainSkippedNoSigner: '요청에 서명자가 나와 있지 않음(이 조회는 서명자의 상태를 읽음)',
	ChainSkippedNoChain: '요청에 체인이 나와 있지 않음: 위에 체인 ID를 입력하고 다시 분석해 주세요',
	CreateByTheTransaction: '트랜잭션이 직접 CREATE로 생성, 보낸 주소 {creator}',
	CreateBy: '{creator} 주소가 CREATE로 생성',
	Create2By: '{creator} 주소가 CREATE2로 생성, salt {salt}',
	CreationHow: '{scheme}; 초기화 코드 {n}바이트, keccak {hash}',
	CreationHowSends: '{scheme}; 초기화 코드 {n}바이트, keccak {hash}; {wei} wei를 함께 보냄',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
