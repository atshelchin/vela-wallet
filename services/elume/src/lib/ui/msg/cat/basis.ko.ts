/**
 * 핵심 메시지(basis): 항목마다 "어떻게 알게 됐는지"를 적는 짧은 근거 문구예요. 개조식 명사형(「~읽음」
 * 「~비교함」)으로 써요. 무엇을 읽었는지, 어디서, 누구 말인지, 여기서 확인했는지만 적어요. `KO`(`../ko.ts`)에
 * 합쳐져요. 이 파일은 한국어 작성자만 고쳐요(docs/locales.md).
 *
 * 슬롯 값 바로 뒤에는 받침에 따라 바뀌는 조사를 붙이지 않아요(에, 에서, 의, 까지만). 중첩 문구(`AtBlockN`,
 * `ProfileRead*`, `CheckedIn*`, `Role*`)는 명사구라서 부모 문장의 「{at} 기준」「{place}에서」「: {role}」 자리에 들어가요.
 */
import type { MsgKey, Template } from '../types.ts';

export const KO_BASIS = {
	BasisReadFromRequest: '요청에서 읽음',
	BasisSimulatedOn: '{how}, {on} 기준',
	BasisByContractEvent: '{on}; 컨트랙트가 내보낸 이벤트 기준(컨트랙트가 스스로 밝힌 내용)',
	BasisByApprovalEvent: '{on}; 토큰 자체의 Approval 이벤트 기준(토큰이 스스로 기록한 승인 내용)',
	ReadOnChainAt: '{what}: {rpc}에서 체인 ID {chain}, {at} 기준으로 읽음',
	AtBlockN: '블록 {block}',
	AtLatestBlock: '최신 블록',
	TheRpc: 'RPC',
	ProfileReadCode: '코드',
	ProfileReadNonce: '논스(eth_getTransactionCount)',
	ProfileReadBalance: '잔액(eth_getBalance)',
	ProfileReadCodeNonce: '코드와 논스',
	ProfileReadCreationTx: '생성 트랜잭션(eth_getTransactionByHash)',
	ProfileReadTimes: '생성 블록과 이 블록의 시각',
	BlockscoutAnswerFor: '이 주소에 대한 Blockscout의 응답({url})',
	RpcTraceOfBlock: '{rpc}에서 받은 블록 {block}의 트레이스',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'여기서 컴파일해 체인의 코드와 일치를 확인한 소스 코드의 ABI로 디코딩함',
	BasisDecodedWithThePublishedSignatureOfThe:
		'이 주소에서 실행되는 코드가 Elume 목록에 있는 코드이며, 그 코드의 공개된 함수 시그니처로 디코딩함',
	BasisTheTokenSOwnTransferEventIn:
		'이번 실행 중 승인 대상의 호출 구간에서 나온 토큰 자체의 Transfer 이벤트; 호출 후 읽은 승인 한도는 무제한이며 바뀌지 않음',
	BasisTheAllowanceWasNotReadAfterThe: '호출 후 승인 한도를 읽지 않음',
	BasisDecodedWithTheABIASourceChannel: '소스 출처에서 제공한 ABI로 디코딩함(여기서 재현하지 않음)',
	BasisTheABIASourceChannelServes: '소스 출처에서 제공한 ABI',
	BasisAListSPublisher: '목록을 펴낸 곳',
	BasisTheExplorerSNameForTheAddress:
		'블록 탐색기(Blockscout)에서 이 주소에 붙인 이름, 여기서 확인하지 않음',
	BasisTheReRunComparedWithTheReceipt: '다시 실행한 결과를 영수증(receipt)과 비교함',
	BasisTheReRunDoesNotReproduceThe:
		'다시 실행해도 영수증(receipt)에 기록된 성공 여부가 재현되지 않음',
	BasisTheGasIsNotCompared: '가스는 비교하지 않음',
	BasisStillLooking: '아직 찾는 중',
	BasisDecodedStrictlyHereWithTheReproducedABI: '재현한 ABI로 여기서 엄격하게 디코딩함',
	BasisEachCandidateDecodedStrictlyHere: '후보마다 여기서 엄격하게 디코딩함',
	BasisReadFromTheCalldataHere: '호출 데이터를 여기서 읽음',
	BasisReadHereFromTheDecodedArgumentsBy: '디코딩한 인자에서 전달 구조에 따라 여기서 읽음',
	BasisDecodedStrictlyHereFromTheRequestS: '요청의 바이트를 여기서 엄격하게 디코딩함',
	BasisTheCodeSHashReadAtThe:
		'그 블록에서 읽은 코드의 해시가 Elume에 기록된 해시와 같음; 시그니처는 Uniswap 자체의 것',
	BasisTheOfficialERC7730Registry: '공식 ERC-7730 레지스트리',
	BasisCheckedHereTheRequestAgainstTheDescriptor: '여기서 요청을 표시 정의 파일과 대조함',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'서명과 해시는 여기서 확인함; EAS 철회 여부는 RPC가 돌려준 값 그대로',
	BasisNoAuditorIsTrusted: '설정에 신뢰하는 감사 기관이 없음',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'신뢰하는 감사 기관의 증명을 하나씩 여기서 확인함',
	BasisCrossCheckedHereAgainstAStrictDecoding: '요청을 엄격하게 디코딩한 결과와 여기서 대조함',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'호출 후 토큰 자체가 UNDERLYING_ASSET_ADDRESS(), POOL(), borrowAllowance()에 응답한 값',
	BasisNotModelledByThisSimulation: '이 시뮬레이션의 분석 범위 밖',
	BasisTheAccountSAnswersToASafe: 'Safe의 조회 함수에 계정이 응답한 값',
	BasisThisSimulationSOwnSetting: '이 시뮬레이션 자체의 설정',
	SimHowReceiptStyleGasUsedRefundsApplied: '영수증(receipt) 방식의 가스 사용량, 환급 반영',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'이번 실행에서 EntryPoint가 내보낸 UserOperationEvent와 UserOperationRevertReason',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'모의 번들러가 서명된 그대로의 오퍼레이션으로 EntryPoint의 handleOps를 호출함',
	SimHowThisCallSResultApproximatedTheAccount:
		'이 호출의 결과(근사치: 계정의 검증은 실행하지 않음)',
	SimHowThisCallSResult: '이 호출의 결과',
	BasisNotConfirmedAgainstTheNetworkSOwn: '네트워크 자체 자료와 대조하지 않음',
	SimHowTheFailingCallAndAtomicRequiredAsThe: '실패한 호출, 그리고 요청에 적힌 atomicRequired',
	SimHowTheAccountSBalance: '계정의 잔액',
	SimHowTheTokenSBalanceOfBeforeAndAfter: '실행 전후 토큰의 balanceOf(토큰 자체 코드의 응답)',
	BasisTheTokenSOwnEvent: '토큰 자체의 이벤트',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'계정의 잔액, 그리고 이번 실행의 이벤트에 나온 각 토큰의 balanceOf',
	SimHowTheTokenSBalanceOfAgainstItsEvents: '토큰의 balanceOf를 그 토큰의 이벤트와 대조함',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf가 한 워드(32바이트) 값으로 응답하지 않음',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'호출 후 토큰의 allowance()가 응답하지 않으며, 이번 실행에서 승인 한도를 사용함',
	SimHowAllowanceReadAfterTheCalls: '호출 후 읽은 allowance()',
	BasisTheTokenSOwnApprovalEvent: '토큰 자체의 Approval 이벤트',
	SimHowIsApprovedForAllReadAfterTheCalls: '호출 후 읽은 isApprovedForAll()',
	BasisTheTokenSOwnApprovalForAllEvent: '토큰 자체의 ApprovalForAll 이벤트',
	SimHowPermit2SAllowanceReadAfterTheCalls: '호출 후 읽은 Permit2의 allowance()',
	BasisPermit2SOwnApprovalOrPermitEvent: 'Permit2 자체의 Approval 또는 Permit 이벤트',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'RPC가 알려 준 보내는 계정의 현재 논스로 계산한 CREATE 주소; 논스는 지갑이 정하며, 보내는 계정의 다른 트랜잭션이 먼저 블록에 포함되면 컨트랙트는 다른 주소에 생성됨',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'실행 엔진이 준 주소가 CREATE2 정의와 다름(배포한 주소, salt, init code 해시로 여기서 다시 계산함)',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'이 컨트랙트 생성; CREATE2 주소는 배포한 주소, salt, init code 해시로 여기서 다시 계산하며 논스와 무관함',
	SimHowThisCreationAtTheSenderSNonce:
		'이 컨트랙트 생성(이 시뮬레이션에서 쓴 보내는 계정의 논스 기준, 컨트랙트 주소 항목 참고)',
	SimHowTheSafeSStorageAfterTheCall: '호출 후 Safe의 스토리지',
	SimHowTheAccountSStorageAfterTheCall: '호출 후 계정의 스토리지',
	SimHowTheAccountSStorageAfterTheCalls: '모든 호출 후 계정의 스토리지',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'이번 실행에서 계정 자체가 내보낸 ModuleInstalled / ModuleUninstalled 이벤트',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'이번 실행에서 계정 자체가 내보낸 OwnershipTransferred 이벤트',
	SimHowTheSafeSStorageAfterTheCall2: '호출 후 Safe의 스토리지(Safe가 공개한 스토리지 배치로 읽음)',
	SimHowTheSafeSOwnEventsInThe: '이번 실행에서 Safe 자체가 내보낸 이벤트',
	BasisTheGuardSlotCouldNotBeRead: '가드 슬롯을 읽지 못함',
	SimHowExecTransactionSReturnValue: 'execTransaction의 반환값',
	SimHowExecTransactionSResult: 'execTransaction의 결과',
	SimHowTheAccountSCodeAndNonceAfter: '실행 후 계정의 코드와 논스',
	BasisTheRequestDoesNotSayWhetherIt: '요청에는 보낼지 서명만 할지가 나와 있지 않음',
	BasisCREATESAddressFollowsFromTheSender: 'CREATE 주소는 보내는 계정과 그 논스로 정해짐',
	BasisCREATESAddressFollowsFromTheSender2:
		'CREATE 주소는 트랜잭션이 블록에 포함될 때 보내는 계정의 논스로 정해짐; 아래 시뮬레이션은 현재 논스 기준',
	BasisRecoveredHereFromTheTupleSSignature:
		'튜플의 서명으로 여기서 복원함(서명 대상: keccak(0x05 ‖ rlp([chain_id, address, nonce])), EIP-7702 정의 기준)',
	BasisNotDeterminedFromTheRequest: '요청만으로는 확인할 수 없음',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792에서는 지갑과 계정에 맡김',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'personal_sign 정의대로 여기서 계산함: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message)',
	BasisReadHereFromTheMessageSText: '메시지 본문을 여기서 읽음',
	BasisReadFromTheMessageSOwnLines: 'EIP-4361 형식에 따라 메시지의 각 줄에서 읽음',
	BasisTheMessageSOwnFirstLine: '메시지의 첫 줄',
	BasisComputedHereKeccak2560x05RlpChainId:
		'EIP-7702 정의대로 여기서 계산함: keccak256(0x05 ‖ rlp([chain_id, address, nonce]))',
	BasisRecoveredHereFromTheTupleSSignature2:
		'튜플의 서명과 s 값을 뒤집은 짝 서명으로 여기서 복원함(서명 대상: keccak(0x05 ‖ rlp([chain_id, address, nonce])), EIP-7702 정의 기준)',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'EIP-191과 geth 정의대로 여기서 계산함: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ bytes)',
	BasisThe32BytesThemselvesAsTheRequest: '요청에 담긴 32바이트 그대로',
	BasisTheCaseOfEachLetterComparedHere: '글자마다 대소문자를 EIP-55 체크섬과 여기서 비교함',
	BasisReadHereFromTheRequestSJSON: '요청의 JSON 텍스트를 여기서 읽음',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'지갑이 메시지 앞에 접두사를 붙이는지는 요청만으로 확인할 수 없음',
	BasisTheAddressIsOneElumeSOwn: 'Elume 자체 목록에 이 체인에서 이 이름으로 올라 있는 주소',
	BasisElumeSOwnDescriptionOfAListed:
		'목록에 있는 컨트랙트에 대한 Elume 자체 설명(공개된 소스 코드 기준)',
	BasisTheContractNameInTheSourcesA:
		'로컬 컴파일로 체인의 코드를 재현한 소스 코드에 적힌 컨트랙트 이름',
	BasisTheTokenSOwnSymbol: '토큰 자체의 symbol()',
	BasisNotAsked: '조회하지 않음',
	BasisNotAnsweredYet: '아직 응답 없음',
	BasisTheRevertDataDecodedWithTheError:
		'재현한 소스 코드 ABI의 오류 항목으로 디코딩한 실패(revert) 데이터',
	BasisTheRevertDataDecodedWithTheError2:
		'소스 출처에서 제공한 ABI의 오류 항목으로 디코딩한 실패(revert) 데이터(재현하지 않음)',
	BasisTheABIASourceChannelServesNot: '소스 출처에서 제공한 ABI(여기서 재현하지 않음)',
	BasisTheABIOfTheCodeSReproduced: '코드를 재현한 소스 코드 또는 공개된 소스 코드의 ABI',
	BasisNoOutcomeFact: '결과 항목 없음',
	ChainDirectoryAt: '{host}의 체인 디렉터리',
	BasisStillRunning: '아직 실행 중',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'요청을 바탕으로 EIP-712 정의대로 여기서 계산함: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
	BasisComputedHereHashStructMessage: '여기서 계산함: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: '요청에 적힌 타입과 여기서 비교함',
	BasisReadFromTheSignedMessage: '서명하는 메시지에서 읽음',
	BasisTheRequestSDomainTypeReadHere: '요청의 도메인 타입, 여기서 읽음',
	BasisTheRequestSDomainComparedHereWith: '요청의 도메인을 정식 주소와 여기서 비교함',
	BasisTheDomainNamesNone: '도메인에 적힌 것이 없음',
	BasisNamedByTheDomainButNotPart: '도메인에 적혀 있지만 서명 내용에는 포함되지 않음',
	BasisTheRequestSSpenderAndChainCompared: '요청의 승인 대상과 체인을 Elume 목록과 여기서 비교함',
	BasisNotReducedToTheSummarySItems: '요약 항목으로 줄이지 않음',
	BasisTheTokenSOwnSymbolAndDecimals: '체인에서 읽은 토큰 자체의 symbol()과 decimals()',
	BasisTheSafeSOwnVERSIONReadOn: '체인에서 읽은 Safe 자체의 VERSION()',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'여기서 계산한 코드의 keccak256이 safe-deployments에 공개된 그 배포의 해시와 같음(각 해시는 2026년 11월 이더리움 메인넷의 코드와 대조함)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'서명된 금액과 시각으로 Seaport의 _locateCurrentAmount와 같은 방식으로 여기서 계산함(체인에서 읽은 블록 시각 기준)',
	BasisTheSimulationDoesNotShowTheRequest: '시뮬레이션에 요청의 효과가 나타나지 않음',
	BasisTheAppDataHasNotBeenRead: 'app data를 아직 읽지 않음',
	BasisElumeSTokenList: 'Elume 토큰 목록',
	BasisTheTokenSOwnSymbolComparedHere: '토큰 자체의 symbol()을 Elume 토큰 목록과 여기서 비교함',
	BasisDecodedWithTheABIOfTheCode:
		'코드를 재현한 소스 코드 또는 그 코드의 공개된 소스 코드의 ABI로 디코딩함',
	BasisElumeSTablesOrTheReportS: 'Elume 자체 목록 또는 보고서의 카드',
	BasisComparedHereWithTheRequest: '요청과 여기서 비교함',
	BasisTheSignedAppDataIsZero: '서명된 appData가 0임',
	BasisKeccak256OfTheSuppliedTextComputedHere: '제공된 텍스트의 keccak256, 여기서 계산함',
	BasisNoRequestWasMade: '조회 요청을 보내지 않음',
	BasisKeccak256OfTheReturnedBytesComputedHere: '돌려받은 바이트의 keccak256, 여기서 계산함',
	BasisTheRequestMadeFromThisBrowserIt:
		'이 브라우저에서 보낸 조회 요청: 서명된 appData 해시만 보냈고 그 밖에는 아무것도 보내지 않음(주소도 주문도 보내지 않음)',
	BasisNoVerifiedAppDataDocument: '검증된 app data 문서 없음',
	BasisReadFromTheVerifiedDocument: '검증된 문서에서 읽음',
	BasisTheDocumentIsNotJSON: '문서가 JSON이 아님',
	BasisTheAppSOwnNameForItself: '문서에 앱이 스스로 적은 자기 이름',
	BasisReadFromTheVerifiedDocumentNotInterpreted: '검증된 문서에서 읽음; 여기서 해석하지 않음',
	BasisAnAnomalousEncoding: '표준과 다른 인코딩',
	BasisNotInCoWSHookFormat: 'CoW의 훅 형식이 아님',
	BasisReadFromTheVerifiedDocumentHowIt:
		'검증된 문서에서 읽음; 어떻게 청구되는지는 CoW의 오프체인 규칙에 따름',
	BasisCompiledHereAndComparedWithTheCode: '여기서 컴파일해 RPC가 돌려준 코드와 비교함',
	BasisNoRPCReturnedTheCode: '코드를 돌려준 RPC가 없음',
	BasisEachChannelSOwnAnswer: '각 소스 출처의 응답',
	BasisNotCheckedYet: '아직 확인하지 않음',
	BasisTheBlockThePositionNamesAsThe:
		'지정한 위치의 블록(노드가 알려 준 블록); 아래의 모든 조회는 이 블록의 해시에 고정함',
	BasisTheLatestBlockAsTheNodeIdentified:
		'노드가 알려 준 최신 블록, 즉 시뮬레이션을 실행하는 블록; 아래의 모든 조회는 이 블록의 해시에 고정함',
	BasisScannedHereInTheCodeTheRPC: 'RPC가 돌려준 코드를 여기서 훑어봄',
	BasisHashedHereFromTheReproducedABI: '재현한 ABI로 여기서 해시를 계산함',
	BasisFromSourcesCompiledHereThatReproduceThe: '여기서 컴파일해 코드를 재현한 소스 코드 기준',
	BasisNoABIWasFound: 'ABI를 찾지 못함',
	BasisNoReport: '보고서 없음',
	BasisTheERC7730DescriptorSRendering: 'ERC-7730 표시 정의 파일에 따른 표시',
	BasisNoItemStatesWhatTheRequestDoes: '요청이 무엇을 하는지 밝힌 항목이 없음',
	BasisTheListsAsked: '조회한 목록',
	BasisTheCodeReadHasNoBasis: '코드를 읽은 근거가 없음',
	BasisReadFromTheMessageSOwnLines2:
		'EIP-4361 형식에 따라 메시지의 각 줄에서 읽고, RPC가 돌려준 블록 시각과 비교함',
	BasisTheSignerSNonceWasNotRead: '서명자의 논스를 읽지 않음',
	BasisTheSignerOrItsNonceIsNot: '서명자나 그 논스를 알 수 없음',
	BasisComputedHereFromTheOperationSFields:
		'오퍼레이션의 필드로 여기서 계산함(오퍼레이션에 지정된 EntryPoint의 getUserOpHash 정의 기준)',
	BasisTheTokenSOwnSymbolAndDecimals2: '토큰 자체의 symbol()과 decimals()',
	BasisSourcifyAndBlockscout: 'Sourcify와 Blockscout',
	BasisComputedHereFromTheRequestSOwn: 'ERC-8213 정의대로 요청 자체의 바이트로 여기서 계산함',
	BasisGoPlusSAddressSecurityAPIAClosed: 'GoPlus의 주소 보안 API(비공개 서비스)',
	AnswerNotJson: '응답이 JSON이 아님',
	SourcesNotCompiledBasis: '여기서 소스 코드를 컴파일하지 못함: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'RPC로 체인에서 읽은 토큰 자체의 symbol()과 decimals()',
	NoAbiHasSelector: '이 셀렉터의 함수가 있는 ABI가 없음',
	NotDecoded: '디코딩하지 않음',
	CalldataNoSelector: '호출 데이터에 셀렉터가 없음',
	DescriptorAttestedRendering:
		'설정에서 신뢰하는 감사 기관이 증명한 ERC-7730 표시 정의 파일(여기서 확인함)',
	AbiChannelServes: '{channel}에서 제공한 ABI',
	DebtTokenConfirmedByPool:
		'호출 후 풀의 getReserveData()에 이 토큰이 그 리저브의 부채 토큰으로 나옴',
	OnStateAnd: '{on} 기준; {what}',
	AllowanceFellByTransfer:
		'승인 대상의 호출 구간에서 소유자 주소에서 나간 토큰 Transfer 이벤트, 그리고 호출 전후에 읽은 allowance() 값이 그 전송 수량만큼 줄어듦',
	Permit2AllowanceReadAfter: '호출 후 읽은 Permit2의 allowance()',
	TokenAllowanceReadAfter: '호출 후 읽은 토큰의 allowance()',
	Permit2AllowanceNoAnswer: '호출 후 Permit2의 allowance()가 범위 안의 세 워드로 응답하지 않음',
	TokenAllowanceNoAnswer: '호출 후 토큰의 allowance()가 한 워드 값으로 응답하지 않음',
	BasisChannel: '{channel}',
	CodeReadHashed: '체인 ID {chain}의 블록 {block}에서 읽은 코드, 여기서 해시를 계산함',
	CodeReadAt: '체인 ID {chain}의 블록 {block}에서 읽은 코드',
	RegistryUnreadable:
		'{why}. 레지스트리를 읽지 못해, 여기서는 표시 정의 파일에 따라 보여 주는 내용이 없어요.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, 그리고 ERC-20 표준에서 정한 {signature}의 의미',
	ListNamesAddressAs: '{publisher}의 목록 {title}에서 이 주소를 {symbol} 토큰으로 표기함',
	ListNamesAddressAsS: '{publisher}의 목록 {title}에서 이 주소를 {symbol} 토큰으로 표기함',
	ElumeListNamesAddressAs: 'Elume 토큰 목록({issuer})에서 이 주소를 {symbol} 토큰으로 표기함',
	SimHowSafeStorageAnd: '호출 후 Safe의 스토리지; {how}',
	NewImplementationFound:
		'새 구현 컨트랙트의 코드를 여기서 해시해 Safe가 공개한 배포 목록에서 찾음(safe-deployments, 각 항목은 메인넷과 대조함)',
	NewImplementationCompared: '새 구현 컨트랙트의 코드를 Safe가 공개한 배포 목록과 비교함',
	ImplementationNameReproduced:
		'여기서 재현한 소스 코드에 적힌 구현 컨트랙트의 이름; 프록시 자체 소스 코드에 적힌 이름: {proxy}',
	ImplementationNameChannel:
		'소스 출처에서 제공한 소스 코드에 적힌 구현 컨트랙트의 이름; 프록시 자체 소스 코드에 적힌 이름: {proxy}',
	SafeReadRunOn: '{what}, {on} 기준으로 실행함',
	SafeReadOwnersThreshold: 'Safe의 getOwners와 getThreshold',
	SafeReadOwners: 'Safe의 getOwners',
	SafeReadNonce: 'Safe의 nonce()',
	SafeReadVersion: 'Safe의 VERSION()',
	SafeReadGuardSlot: 'Safe의 가드 슬롯',
	SafeReadViewFunctions: 'Safe 자체의 조회 함수',
	SimHowYourObservedChanges: '관찰된 내 잔액 변화',
	SimHowSendersObservedChanges: '관찰된 보내는 계정의 잔액 변화',
	SimHowSafesObservedChanges: '관찰된 Safe의 잔액 변화',
	DomainHashTyped: '여기서 계산함: {ty} 타입으로 계산한 도메인의 hashStruct',
	VerifyingContractSigned: '서명에 들어가는 도메인의 검증 컨트랙트: {role}',
	RoleTokenChecksPermit: '이 Permit 서명을 확인하는 토큰',
	RoleTokenChecksAuthorization: '이 서명된 전송을 확인하는 토큰',
	RoleTokenChecksCancellation: '이 취소 서명을 확인하는 토큰',
	RoleContractChecksAuthorization: '이 권한 부여를 확인하는 컨트랙트',
	RoleSafeOwnersSignMessage: '소유자가 이 메시지에 서명하는 Safe',
	RoleSafeOwnersSign: '소유자가 서명하는 Safe',
	FormatCheckedPublished:
		'타입이 이 형식의 타입과 정확히 같음({source}에 정의된 typehash 기준, 2026년 11월에 읽음; 배포된 코드와는 대조하지 않음)',
	FormatCheckedUniswapX:
		'타입이 이 형식의 타입과 정확히 같음: Permit2의 고정된 앞부분(Permit2의 배포된 코드에서 찾음)에 UniswapX의 {reactor} 컨트랙트가 Permit2에 넘기는 witness 타입이 이어짐; 그 컨트랙트가 {on}에서 체결한 주문에서 정확히 이 타입에 대한 스왑 사용자의 서명을 복원함(2026년 11월 확인)',
	FilledOnArbitrumOnly: 'Arbitrum(이더리움 메인넷에서 체결한 주문은 없음)',
	FormatCheckedIn:
		'타입이 이 형식의 타입과 정확히 같음; 이 typehash를 이더리움 메인넷의 {place}에서 찾음(2026년 11월 확인)',
	CheckedInEip2612: 'USDC, UNI, AAVE의 배포된 코드',
	CheckedInDai: 'DAI의 배포된 코드',
	CheckedInPermit2: 'Permit2의 배포된 코드',
	CheckedInPermit2Witness:
		'Permit2의 배포된 코드(타입의 고정된 앞부분; witness 타입은 승인 대상이 정한 것)',
	CheckedInSafeTx: 'Safe 1.1.1, 1.3.0, 1.4.1 싱글톤의 배포된 코드',
	CheckedInSeaport: 'Seaport 1.1, 1.4, 1.5, 1.6의 배포된 코드',
	CheckedInCow: 'CoW Protocol 정산 컨트랙트의 배포된 코드',
	CheckedInOneInch: '1inch AggregationRouterV6의 배포된 코드',
	CheckedInFiatToken: 'USDC FiatTokenV2_2의 배포된 코드',
	CheckedInSafeMessage: 'Safe CompatibilityFallbackHandler 1.3.0, 1.4.1의 배포된 코드',
	CheckedInComet: 'Compound III의 CometExt',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'Aave V3의 부채 토큰',
	ProbesRunOn:
		'요청을 실행한 뒤 {on} 기준으로 돌린 시험 호출(위임이 적용되고 시험하는 쪽에 ETH가 있다고 가정함)',
	ChannelContractName: '{channel}: 제공한 소스 코드에 적힌 컨트랙트 이름(여기서 재현하지 않음)',
	WellKnownDeployment:
		'Elume의 널리 알려진 배포 목록에 이 체인에서 이 이름으로 올라 있는 주소(프로토콜이 공개한 배포 목록 기준: {url})',
	GapNoExplorerForChain: '체인 ID {chain}에는 Elume에서 아는 Blockscout 인스턴스가 없음',
	GapSignersOwnAccount: '조회하지 않음: 서명자 자신의 계정(온체인 상태만 읽음)',
	GapBlockscoutUnknownAddress: 'Blockscout에 이 주소 정보가 없음',
	GapBlockscoutNoName: 'Blockscout에 이름이 없음',
	GapIdentifiedByCodeHash:
		'조회하지 않음: 코드 해시로 {name} 컨트랙트임을 확인함(여기서 읽은 코드가 Elume에 기록된 그 컨트랙트의 코드와 같음)',
	GapSourcifyNotAnswered: 'Sourcify에서 아직 응답 없음',
	GapSourcifyNoRecord: 'Sourcify에 배포 기록이 없음',
	GapBlockscoutNotAskedSigner: 'Blockscout에 조회하지 않음(서명자 자신의 계정)',
	GapBlockscoutNoCreation: 'Blockscout에 생성 트랜잭션 정보가 없음',
	GapBlockscoutUnknown: 'Blockscout에 정보가 없음',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: '설정에서 GoPlus를 꺼 둠',
	GapBlockTimesNotRead: '블록 시각을 읽지 않음',
	ChainReadOnState:
		'체인 ID {chain}에서 {on} 기준으로 읽음; 모든 조회를 그 해시에 고정함; 호출은 eth_call처럼 revm에서 실행함; 검증 안 됨',
	ChainReadAtBlock:
		'{rpc}에서 체인 ID {chain}의 블록 {block}({hash}) 기준으로 읽음; 모든 조회를 그 해시에 고정함; 호출은 eth_call처럼 revm에서 실행함; 검증 안 됨',
	BasisRpcAnswerAboutTx: '트랜잭션 {hash}에 대한 {rpc}의 응답',
	BasisRpcHeaderOfBlock: '{rpc}에서 받은 블록 {block}의 헤더',
	BasisRpcTraceOfBlock: '{rpc}에서 받은 블록 {block}의 트레이스',
	BasisTheRpcAsked: '조회한 RPC'
} satisfies Partial<Record<MsgKey, Template>>;
