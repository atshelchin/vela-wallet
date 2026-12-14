/**
 * 核心訊息（contracts）：每個 id 的繁體中文（台灣）範本，關於程式碼、原始碼、代理合約與 RPC。併入 `ZH_TW`
 * （`../zh-TW.ts`），由其 `satisfies Templates` 確保每個 id 都有譯文。本檔只由 zh-TW 的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_CONTRACTS = {
	ValueNone: '無',
	ValueUnknown: '不明',
	ItemList: '{items}',
	RpcNameUser: '你的 RPC（{host}）',
	RpcNamePrivate: 'Elume 的 RPC 服務',
	RpcNamePublic: '公開 RPC（{host}）',
	RpcAttemptError: '{rpc}：錯誤{code}：{message}',
	RpcAttemptFailed: '{rpc}：{reason}',
	RpcNoneKnownForChain: '不知道鏈{chain}有哪個 RPC：請新增一個',
	LatestBlockReadDropped: '讀取最新區塊的請求被中斷了',
	NoRpcAnswered: '沒有任何 RPC 回應',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: '這筆交易不在任何區塊中',
	PinTxInGenesis: '這筆交易在創世區塊中',
	PinNoBlock: '節點沒有回傳區塊',
	RpcSaid: '{rpc}：{what}',
	GetCodeNotString: 'eth_getCode 回傳的不是字串',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes}位元組，依{rpc}的回傳（未經證實）',
	BytecodeNone: '沒有程式碼，依{rpc}的回傳（未經證實）',
	DelegationRunsCodeOf: '這個帳戶執行{delegate}的程式碼：{bytes}位元組，依{rpc}的回傳（未經證實）',
	CheckedThroughDelegate:
		'下方的原始碼和 ABI 屬於被委託方。帳戶之後可以變更委託；這裡描述的是它目前的狀態。',
	CodeNotReadByAnyRpc:
		'沒有任何 RPC 回傳程式碼（{attempts}），因此無從比對。為這條鏈新增一個 RPC，就能查核。',
	LocalCompileExact: '瀏覽器中的 solc {version}重現了鏈上的程式碼：完全相符，包括中繼資料',
	LocalCompilePartial: '瀏覽器中的 solc {version}重現了鏈上的程式碼：除了中繼資料之外都相符',
	FilledLibraryAddresses: '函式庫地址{addresses}',
	FilledImmutables: '{n}個 immutable 值',
	FilledMetadataSections: '{n}段中繼資料，由第二次編譯定位（它內嵌了其他合約）',
	PartialMatchSourcesMayDiffer:
		'程式碼相同，但原始碼在不影響程式碼的部分，可能與部署時不同：註解、命名、檔案結構。',
	SourcesDoNotReproduce:
		'{channel}表示這些原始碼已驗證，但瀏覽器中的 solc {version}把它們編譯成了不同的程式碼（{reason}）。它提供的 ABI 只是它的說法。',
	SourcesDoNotReproduceNoChannel:
		'原始碼來源表示這些原始碼已驗證，但瀏覽器中的 solc {version}把它們編譯成了不同的程式碼（{reason}）。它提供的 ABI 只是它的說法。',
	SourcesNotCompiled: '原始碼無法在這裡編譯：{reason}。{channel}提供的 ABI 只是它的說法。',
	SourcesNotCompiledNoChannel:
		'原始碼無法在這裡編譯：{reason}。原始碼來源提供的 ABI 只是它的說法。',
	NotCompiledTakenOnWord:
		'{reason}：{channel}的驗證結論（{claim}）和 ABI 都只是採信它的說法，沒有在這裡重現。',
	AbiFromLocalCompile: '來自本機編譯（{n}個函式）',
	AbiAsChannelServes: '依{channel}提供的原樣，未重現（{n}個函式）',
	AbiAsTheChannelServes: '依原始碼來源提供的原樣，未重現（{n}個函式）',
	CompileUnavailable: 'solc 無法在瀏覽器中執行：{reason}',
	CompileSecondFailed: '用來定位內嵌中繼資料的第二次編譯失敗：{reason}',
	CompileNoSources: 'standard JSON 輸入中沒有原始碼',
	CompileInputNotObject: 'standard JSON 輸入不是物件',
	CompileSettingsNotObject: 'standard JSON 的 settings 不是物件',
	CompileOutputNotJson: '編譯器的輸出不是 JSON',
	CompileOutputNotObject: '編譯器的輸出不是物件',
	CompileReportedErrors: '編譯器回報了錯誤：{errors}',
	CompileOutputNoContracts: '編譯器的輸出中沒有合約',
	CompileOutputNoContract: '編譯器的輸出中沒有合約{name}',
	CompileNoDeployedBytecode: '輸出中的{name}沒有部署後的位元組碼',
	CompileNoBytecodeObject: '{name}沒有位元組碼物件',
	CompileReferenceListUnreadable: '有一份參照清單無法讀取',
	CompileSourcesNotInput: '原始碼來源提供的檔案無法組成編譯器輸入',
	CompileEditedOtherMetadata: '修改後的編譯產生了不同的中繼資料區段',
	MismatchLength: '重新編譯的程式碼是{compiled}位元組，鏈上的程式碼是{on_chain}位元組',
	MismatchBytes: '重新編譯的程式碼與鏈上的程式碼不同',
	MismatchBadOutput: '編譯器的輸出無法使用：{reason}',
	BadOutputLibraryNot20: '有一處函式庫參照不是 20 位元組',
	BadOutputOutsideCode: '有一處參照指向程式碼之外',
	BadOutputTruncatedPlaceholder: '有一個函式庫預留位置被截斷',
	BadOutputNotHex: '位元組碼不是十六進位',
	GetCodeNotHex: 'eth_getCode 回傳的不是十六進位位元組',
	NotAttemptedTrustChannel: 'Elume 設定為採信原始碼來源的驗證，不自行編譯',
	NotAttemptedNotSolidity: '只有 Solidity 原始碼會在本機編譯',
	NotAttemptedNotRelease: '編譯器不是 Solidity 的正式版本',
	NotAttemptedNoCode: '讀不到鏈上的程式碼，沒有可以比對的對象',
	ProxyNoDelegatecall: '不是：程式碼中沒有 DELEGATECALL，只會執行它自己的程式碼',
	ProxyUnrecognized:
		'這段程式碼可以用 DELEGATECALL 轉交呼叫，但不符合任何標準的代理合約配置（EIP-1167、EIP-7511、EIP-1967、EIP-1967 beacon、EIP-1822、ZeppelinOS、EIP-2535、Safe、EIP-897）。自訂的代理合約，或把呼叫轉交給函式庫的程式碼，看起來就是這樣。它的 DELEGATECALL 通往哪裡，這裡沒有追蹤（模擬會顯示這次執行實際發出的 DELEGATECALL）。',
	ProxyNotRead: '無法讀出這是不是代理合約：{reason}。',
	ProxyRunsCodeOf: '{kind}：執行{implementation}的程式碼',
	ProxyKindBeacon: 'EIP-1967 beacon 代理合約（beacon {beacon}）',
	ProxyDiamondFacet: 'EIP-2535 diamond：{selector}對應的 facet 是{implementation}',
	ProxyDiamondFacetThisCall: 'EIP-2535 diamond：這個呼叫對應的 facet 是{implementation}',
	ProxyEvidenceEmbedded: '地址寫在代理合約的程式碼中',
	ProxyEvidenceSlot: '儲存槽{name}（{value}…），依{rpc}的回傳（未經證實）',
	ProxyEvidenceBeacon: '{slot}，再讀取 beacon {beacon}的 implementation()',
	ProxyEvidenceFacet: 'diamond 上的 facetAddress({selector})，依{rpc}的回傳（未經證實）',
	ProxyEvidenceGetter: '合約自己的{getter}回傳值，依{rpc}的回傳（未經證實）',
	ProxyBeaconNoImplementation: 'beacon {beacon}沒有提供 implementation()',
	ProxyCodeNotRead: '讀不到鏈上的程式碼',
	UpgradeableProxyAtBlock:
		'代理合約中存著實際執行的程式碼（實作合約）的地址，控制代理合約的人隨時可以把它指向其他程式碼。以下描述的是它在讀取的區塊上的狀態。',
	UpgradeableProxyNow:
		'代理合約中存著實際執行的程式碼（實作合約）的地址，控制代理合約的人隨時可以把它指向其他程式碼。以下描述的是它目前的狀態。',
	ProxyDetectionAgrees: '一致（{kind}）',
	NoVerifiedSourcesFound: '有回覆的原始碼來源都沒有這段程式碼的原始碼，因此讀不出它會做什麼。',
	NoVerifiedSourcesSomeNotAsked:
		'有回覆的原始碼來源都沒有這段程式碼的原始碼，因此讀不出它會做什麼。有些原始碼來源無法查詢：{channels}。',
	ChannelNoAnswerBecause: '{channel}（{reason}）',
	NoSourceChannelForChain: '沒有任何原始碼來源涵蓋這條鏈。',
	NoChannelUsableAnswer:
		'沒有任何原始碼來源給出可用的回覆：{channels}。是否有已驗證的原始碼，無法確定。',
	ChannelRateLimited: '受到速率限制',
	ChannelAnswerUnreadable: '回覆無法解讀',
	ChannelInstanceRefused: '這個執行個體拒絕了請求',
	ChannelNoAnswer: '沒有回覆',
	CalledFunctionCandidates:
		'來自 4byte.sourcify.dev 簽名資料庫：{list}。每一個的雜湊都是{selector}（已在這裡核對），但不同的函式可能共用同一個選擇器，也沒有任何依據把這個合約與其中任何一個連在一起。',
	SignatureSeenVerified: '{signature}（曾出現在已驗證的合約中）',
	FourByteKnowsNone: '4byte.sourcify.dev 沒有這個選擇器的簽名',
	FourByteNotAsked: '無法查詢 4byte.sourcify.dev：{reason}',
	FunctionNoVerifiedSources: '找不到已驗證的原始碼',
	FunctionNoCodeAtAddress: '這個地址上沒有合約程式碼',
	ReadAtLatestNotPosition:
		'讀不到指定位置所在的區塊（{reason}），因此這個合約的程式碼、儲存槽和呼叫都是在最新區塊上讀取的：它們可能與模擬所依據的狀態不同。',
	NoCodeAtListedAddress:
		'Elume 的表把這個地址列為{name}，但它在這條鏈上沒有程式碼：在這條鏈上，這個地址並不是那個合約，所以不會標上任何協定名稱。',
	CodeOnFile: '這裡的程式碼是公開發布的{name}程式碼（它的雜湊{hash}與存檔相同）',
	CodeNotTheOneOnFile:
		'Elume 的表把這個地址列為{name}，但這裡程式碼的雜湊是{hash}，不是{expected}：這不是 Elume 為該合約在這條鏈上存檔的程式碼。',
	ImplementationHasNoCode:
		'代理合約指向{implementation}，但這個地址沒有程式碼：呼叫這個代理合約不會有任何作用，或者會回滾。',
	StepReadingCode: '正在讀取鏈上的程式碼……',
	StepAskingChannel: '正在向{channel}查詢已驗證的原始碼……',
	StepAskingChannelImplementation: '正在向{channel}查詢實作合約的已驗證原始碼……',
	StepCompiling: '正在用瀏覽器中的 solc {version}編譯{contract}（原始碼依{channel}提供的原樣）……',
	StepCompilingImplementation:
		'正在用瀏覽器中的 solc {version}編譯實作合約{contract}（原始碼依{channel}提供的原樣）……',
	StepResolvingProxy: '正在檢查它是不是代理合約……',
	StepReadingImplementation: '正在讀取實作合約的程式碼……',
	StepLookingUpSignature: '正在 4byte.sourcify.dev 上查詢選擇器……'
} satisfies Partial<Record<MsgKey, Template>>;
