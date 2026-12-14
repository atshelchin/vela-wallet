/**
 * Korean words of the core's closed sets (`MsgWord`), quote attributions (`QuoteBy`), separators
 * (`MsgSep`) and the ordinal. Every word is a plain noun phrase (no forms): a Korean particle
 * that depends on the final sound never follows a word, so a template puts only an invariant
 * particle after it (의, 에, 에서, 도, 만, 까지) or uses it as a label's value (「…: {x}」).
 * Where each family lands:
 *
 * - Spender*, Subject*: whole noun phrases (「승인 대상」「1inch 라우터」「검증 컨트랙트」, and the
 *   name 「Permit2」): a template writes 「{spender}의 …」「{who}에서 …」, never 「{who} 컨트랙트」
 *   (「검증 컨트랙트 컨트랙트」).
 * - Account*: 「내 계정」「보낸 사람 계정」「이 Safe」 (「{account}의 잔액」「{account}에서는 …」).
 * - SignIn*, Field*, Message / Call: nouns (「로그인 메시지의 {field}」「{what}: …」「{whole}의 모든 인자」).
 * - Format*, Proxy*, Panic*, Builtin*, Gap*, Unconfirmed*: noun phrases after a colon, in a list or
 *   in a label's value.
 * - SafeGs*, Trace*, Gas*: clauses with a nominal ending (「…함」「…없음」), so they read whole after
 *   a colon or inside brackets, in the middle of a sentence as at its end.
 * - Status* / Run*Word: 「성공」「실패」 (「온체인 결과: {status}」「재실행 결과: {run}」).
 * - Net*: 이더리움 in Hangul (as Korean wallets and exchanges write it); every other network by
 *   its Latin name (「{network} 네트워크」).
 * - Template*: the ERC-20 template's intent as a short label (shown in quotation marks).
 * - Hook*: 「사전」「사후」, before 「훅」 (「사전 훅」「사후 훅」).
 *
 * Ordinal: the slot already says 「168번째」; a template writes 「{nth} 트랜잭션」, never
 * 「{nth}번째」 or 「제{nth}」.
 */
import type { LocaleWords } from './words.ts';

export const WORDS_KO = {
	/** The core's closed sets of words (`MsgWord`). */
	words: {
		SpenderTheSpender: '승인 대상',
		Spender1inchRouter: '1inch 라우터',
		SpenderNotCanonicalPermit2: '검증 컨트랙트(Permit2의 정식 주소가 아님)',
		SignInUri: 'URI',
		SignInVersion: '버전',
		SignInChainId: '체인 ID',
		SignInNonce: '논스',
		SignInIssuedAt: '발급 시각',
		SignInExpirationTime: '만료 시각',
		SignInNotBefore: '유효 시작 시각',
		SignInRequestId: '요청 ID',
		NotSet: '설정되지 않음',
		FormatEip2612: 'EIP-2612 Permit 서명(토큰 승인)',
		FormatDai: 'DAI 방식 Permit 서명(토큰 승인)',
		FormatPermit2Single: 'Permit2 승인(PermitSingle)',
		FormatPermit2Batch: 'Permit2 승인 여러 건(PermitBatch)',
		FormatPermit2Transfer: 'Permit2 1회 전송(PermitTransferFrom)',
		FormatPermit2BatchTransfer: 'Permit2 1회 전송 여러 건(PermitBatchTransferFrom)',
		FormatPermit2Witness: 'witness 데이터가 붙은 Permit2 1회 전송(PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'UniswapX 주문(ExclusiveDutchOrder, Permit2를 통해 서명)',
		FormatUniswapXV2: 'UniswapX 주문(V2DutchOrder, Permit2를 통해 서명)',
		FormatUniswapXV3: 'UniswapX 주문(V3DutchOrder, Permit2를 통해 서명)',
		FormatSafeTx: 'Safe 트랜잭션(SafeTx, Safe 1.1.1 이상)',
		FormatSeaport: 'Seaport 주문(OrderComponents)',
		FormatCow: 'CoW Protocol 주문',
		FormatOneInch: '1inch 지정가 주문(v4)',
		FormatTransferAuthorization: '전송 서명(EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'받는 사람만 실행할 수 있는 전송 서명(EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization: '전송 서명 취소(EIP-3009 CancelAuthorization)',
		FormatSafeMessage: 'Safe 메시지(SafeMessage, Safe의 폴백 핸들러를 통한 ERC-1271)',
		FormatCometAuthorization: 'Compound III 대리인 권한 부여(Comet allowBySig)',
		FormatMorphoAuthorization: 'Morpho Blue 권한 부여(setAuthorizationWithSig)',
		FormatAaveDelegation: 'Aave V3 신용 위임(DelegationWithSig)',
		SubjectPermit2: 'Permit2',
		SubjectVerifyingContract: '검증 컨트랙트',
		FieldBlockNumber: '블록 번호',
		FieldBlockHash: '블록 해시',
		FieldParentHash: '부모 블록 해시',
		FieldTimestamp: '블록 타임스탬프',
		FieldGasLimit: '블록 가스 한도',
		FieldMiner: '블록 생성자(miner)',
		FieldMixHash: '블록의 mixHash',
		FieldBaseFee: '기본 수수료',
		FieldDifficulty: '블록 난이도(difficulty)',
		FieldExcessBlobGas: '초과 블롭 가스(excessBlobGas)',
		FieldBlobGasUsed: '사용된 블롭 가스(blobGasUsed)',
		FieldL1BlockNumber: 'L1 블록 번호',
		FieldBalance: '잔액 값',
		FieldNonce: '논스 값',
		FieldStorageWord: '스토리지 워드',
		FieldTraceNonce: '트레이스 안의 논스',
		FieldTraceBalance: '트레이스 안의 잔액',
		FieldTxIndex: '트랜잭션 인덱스',
		FieldTxBlockNumber: '트랜잭션의 블록 번호',
		PanicAssert: 'assert 실패',
		PanicOverflow: '산술 오버플로 또는 언더플로',
		PanicDivisionByZero: '0으로 나누기 또는 나머지 연산',
		PanicInvalidEnum: '잘못된 enum 값',
		PanicCorruptStorage: '손상된 스토리지 바이트 배열',
		PanicPopEmpty: '빈 배열에서 pop 실행',
		PanicOutOfBounds: '배열 인덱스 범위 초과',
		PanicTooMuchMemory: '너무 많은 메모리 할당',
		PanicUninitializedFunction: '초기화되지 않은 함수 호출',
		PanicUnknown: '알 수 없는 panic 코드',
		SafeGs010: 'Safe 트랜잭션에 쓸 가스(safeTxGas)가 부족함',
		SafeGs011: '가스 환급액을 ETH로 지급하지 못함',
		SafeGs012: '가스 환급액을 가스 토큰으로 지급하지 못함',
		SafeGs013: '호출이 실패했고, safeTxGas와 gasPrice가 0이라 실행 전체가 되돌려짐',
		SafeGs020: '필요 서명 수에 비해 서명 데이터가 짧음',
		SafeGs021: '컨트랙트인 소유자의 서명이 유효하지 않음',
		SafeGs025: '이 해시에 대한 소유자 한 명의 동의가 빠져 있음',
		SafeGs026: '서명자 중 소유자가 아닌 주소가 있거나, 서명자가 오름차순으로 정렬되지 않음',
		SafeGs001: 'Safe에 필요 서명 수가 설정되지 않음',
		ProxyEip1167: 'EIP-1167 최소 프록시',
		ProxyEip7511: 'EIP-7511 최소 프록시',
		ProxyEip1967: 'EIP-1967 프록시',
		ProxyEip1822: 'EIP-1822(UUPS) 프록시',
		ProxyZeppelinOs: 'ZeppelinOS 프록시',
		ProxyEip2535: 'EIP-2535 다이아몬드',
		ProxySafe: 'Safe 프록시',
		ProxyEip897: 'EIP-897 프록시',
		ProxyCompoundUnitroller: 'Compound 방식 Unitroller(comptrollerImplementation)',
		Message: '메시지',
		Call: '호출',
		TemplateSend: '보내기',
		TemplateSendFrom: '지정한 주소에서 보내기',
		TemplateApprove: '승인',
		TemplateIncreaseAllowance: '승인 한도 늘리기',
		TemplateDecreaseAllowance: '승인 한도 줄이기',
		NetEthereum: '이더리움',
		NetSepolia: 'Sepolia',
		NetHoodi: 'Hoodi',
		NetBnbChain: 'BNB Chain',
		NetPolygon: 'Polygon',
		NetAvalanche: 'Avalanche C-Chain',
		NetGnosis: 'Gnosis',
		NetArbitrumOne: 'Arbitrum One',
		NetArbitrumNova: 'Arbitrum Nova',
		NetRobinhood: 'Robinhood Chain',
		NetOptimism: 'OP Mainnet',
		NetBase: 'Base',
		NetWorldChain: 'World Chain',
		NetUnichain: 'Unichain',
		NetInk: 'Ink',
		NetSoneium: 'Soneium',
		NetMantle: 'Mantle',
		NetCelo: 'Celo',
		NetXLayer: 'X Layer',
		NetArc: 'Arc',
		NetArcTestnet: 'Arc Testnet',
		NetTempo: 'Tempo',
		NetTempoModerato: 'Tempo Moderato',
		NetMonad: 'Monad',
		NetKaia: 'Kaia',
		NetKaiaKairos: 'Kaia Kairos',
		GapL1DataFee: '가스비와 별도로 부과되는 L1 데이터 수수료',
		GapOperatorFee: '운영자 수수료(operator fee)',
		GapArbitrumL1Gas:
			'L1 데이터에 부과되는 가스(가스 한도에 포함되지만, 이번 실행에서는 한도 전체를 실행에 배정함)',
		GapFeeRecipient: '네트워크가 수수료를 보내는 곳(이더리움은 기본 수수료를 소각함)',
		GapSystemTransactions: '네트워크 자체의 시스템 트랜잭션',
		GapNoRefunds: '네트워크가 가스를 환급하지 않는다는 점(여기 나온 가스 수치가 실제보다 낮음)',
		GapHalfLimitCharged: '네트워크가 가스 한도의 최소 절반을 청구한다는 점',
		GapGasLimitCharged: '네트워크가 가스 한도 전체를 청구한다는 점',
		GapPip88Gas:
			'스토리지와 일부 프리컴파일에 대한 Polygon PIP-88 가스 비용(여기 나온 가스 수치가 실제보다 낮음. 가스 한도가 빠듯하면 온체인에서는 가스가 모자랄 수 있음)',
		GapMonadGas:
			'콜드 액세스, 스토리지, 메모리, 프리컴파일에 대한 Monad 자체 가스 비용(가스 한도가 빠듯하면 온체인에서는 가스가 모자랄 수 있음)',
		GapTempoGas:
			'상태를 새로 만들 때 드는 Tempo의 가스(새 스토리지 슬롯이나 계정 하나당 250,000. 가스 한도가 빠듯하면 온체인에서는 가스가 모자랄 수 있음)',
		GapMantleTokenRatio: 'Arsia 이전 Mantle의 토큰 비율(tokenRatio)에 따른 가스 환산',
		GapKaiaComputationCost: 'Kaia의 연산 비용 한도(가스가 남아 있어도 트랜잭션이 멈출 수 있음)',
		GapFeeToken: '네이티브 코인 대신 토큰으로 내는 수수료',
		GapArcTransferLogs: '네이티브 USDC가 움직일 때마다 Arc가 남기는 Transfer 로그',
		GapSubsecondBlocks:
			'다음 블록에 기록되는 초(Base는 200밀리초마다 블록을 만들고 블록 5개에 같은 초를 기록해서, 이번 실행은 최신 블록의 초를 그대로 씀. 다음 블록은 그보다 1초 뒤일 수 있음)',
		GapMonadDelegatedLimits: 'EIP-7702로 위임한 계정에 Monad가 허용하지 않는 동작',
		UnconfirmedTxGasCap: '트랜잭션당 가스 한도',
		UnconfirmedCodeSize: '컨트랙트 크기 한도',
		UnconfirmedPrecompileLimits: '프리컴파일 입력 한도',
		UnconfirmedP256Price: 'P256VERIFY의 가스 가격',
		UnconfirmedCalldataFloor: 'EIP-7623 calldata 최소 비용의 적용 여부',
		UnconfirmedGenesisRules: '네트워크가 처음 시작할 때 따른 이더리움 규칙',
		UnconfirmedRevmAmsterdam: 'revm의 Amsterdam 규칙이 이 네트워크의 규칙을 모두 담고 있는지',
		AccountYours: '내 계정',
		AccountTheSenders: '보낸 사람 계정',
		AccountTheSafe: '이 Safe',
		BuiltinArbitrumPrecompile: 'Arbitrum 프리컴파일 중 하나(ArbSys 등)',
		BuiltinArbitrumNodeInterface: '노드만 응답하는 Arbitrum의 NodeInterface',
		BuiltinArbOs: 'ArbOS 자체 계정',
		BuiltinStylusProgram: 'Stylus 프로그램(WebAssembly)',
		BuiltinBnbPrecompile: 'BNB Chain 자체 프리컴파일 중 하나',
		BuiltinCas20Token: 'CAS20 토큰(BNB Chain의 네이티브 토큰, BEP-702)',
		BuiltinCas20System: 'CAS20 팩토리 또는 레지스트리 중 하나',
		BuiltinB20Token: 'B20 토큰(Base의 네이티브 토큰)',
		BuiltinBaseSystem:
			'Base 시스템 프리컴파일 중 하나(B20 팩토리와 레지스트리, 트랜잭션 컨텍스트, 논스 관리자)',
		BuiltinCeloTransfer: 'CELO 토큰이 쓰는 Celo의 전송 프리컴파일',
		BuiltinAvalancheNativeAsset: 'Avalanche 네이티브 자산 프리컴파일 중 하나',
		BuiltinAvalancheWarp: 'Avalanche Warp 메시징',
		BuiltinArcNativeCoin: 'Arc 네이티브 코인 프리컴파일 중 하나(USDC를 가스 코인으로 씀)',
		BuiltinTip20Token: 'TIP-20 토큰(Tempo의 스테이블코인)',
		BuiltinTempoSystem: 'Tempo 시스템 프리컴파일 중 하나(수수료, 교환, 레지스트리, 키)',
		BuiltinMonadStaking: 'Monad 스테이킹 프리컴파일',
		BuiltinMonadReserve: 'Monad 예비 잔액(reserve balance) 프리컴파일',
		BuiltinKaiaPrecompile: 'Kaia 자체 프리컴파일 중 하나',
		BuiltinKaiaLegacyPrecompile:
			'Istanbul 포크 이전에 배포된 컨트랙트에서 보면 Kaia 자체 프리컴파일에 해당하는 주소',
		StatusSucceeded: '성공',
		StatusFailed: '실패',
		RunSucceedsWord: '성공',
		RunFailsWord: '실패',
		TraceRefused: '조회한 RPC가 이 블록의 트레이스를 제공하지 않음',
		TraceTooLarge: '이 블록의 트레이스가 너무 커서 가져오지 못함',
		TraceInconsistent: '이 블록의 트레이스가 서로 맞지 않아 전혀 쓰지 않음',
		TraceOther: '이 블록의 트레이스를 쓸 수 없음',
		GasNetworkRules: '이 네트워크의 가스 규칙은 분석 범위 밖이라 수치를 비교할 수 없음',
		GasArbitrumNoL1: '가스 중 얼마가 L1 데이터에 쓰였는지 영수증(receipt)에 나와 있지 않음',
		GasRunInconclusive: '재실행이 끝나지 않음',
		SpenderPermit2: 'Permit2',
		NetEthereumMainnet: '이더리움 메인넷',
		HookPre: '사전',
		HookPost: '사후',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: '설명문',
		SignInResources: '리소스'
	},
	/** Whose words a quote is (`QuoteBy`), as a quote's title says it. */
	quoteBy: {
		Node: '노드가 보낸 원문',
		Contract: '컨트랙트가 밝힌 내용',
		Channel: '소스 출처에 적힌 내용',
		Descriptor: '표시 정의 파일 게시자가 적은 내용',
		List: '토큰 목록에 적힌 내용',
		Provider: '서비스 제공자가 밝힌 내용',
		Request: '요청에 적힌 원문',
		Tool: '도구가 출력한 원문',
		Template: 'Elume의 ERC-20 템플릿',
		Transport: '네트워크 요청이 돌려준 원문'
	},
	/**
	 * How a list is joined where it is not a list of nouns (`MsgSep`: clauses, sentences, labels
	 * and values); a list of nouns (`AndBare`) is joined by `Intl.ListFormat`. `And` joins phrases
	 * and clauses that each stand whole: a comma, since 와/과 depends on the final sound and 하고 /
	 * 그리고 would need a verb stem or a sentence boundary.
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ', ',
		Colon: ': ',
		Space: ' '
	},
	/** A position in an order: 「168번째」 (the template writes 「{nth} 트랜잭션」). */
	ordinal: (n: number, intl: string) => `${n.toLocaleString(intl)}번째`
} satisfies LocaleWords;
