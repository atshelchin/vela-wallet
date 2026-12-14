/**
 * 核心訊息（fields）：每個 id 的繁體中文（香港）範本，併入 `ZH_HK`（`../zh-HK.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有譯文。用詞依 zh-HK 詞彙表；槽位旁不手動加空格，由排版處理。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_HK_FIELDS = {
	StatePosFirst: '緊接區塊{block}第一筆交易（索引 0）之前：區塊{parent}之後的狀態（{hash}）',
	StatePosApplied:
		'緊接區塊{block}第{nth}筆交易（索引{index}）之前：區塊{parent}之後的狀態（{hash}），再套用本區塊較早的{index}筆交易',
	StatePosNotApplied:
		'區塊{parent}之後的狀態（{hash}），未套用區塊{block}中較早的{index}筆交易（這是第{nth}筆交易，索引{index}）',
	StatePosRunIn: '區塊{parent}之後的狀態（{hash}），在區塊{block}中執行',
	StatePosAfter: '區塊{parent}之後的狀態（{hash}）',
	AbiNamesReproduced:
		'函數名稱和參數名稱來自源代碼的 ABI：源代碼從{channel}取得，由 Elume 編譯，並與鏈上程式碼相符；並非來自 Clear Signing 描述檔案。',
	AbiNamesReproducedVia:
		'函數名稱和參數名稱來自源代碼的 ABI（即其實現合約{implementation}的 ABI）：源代碼從{channel}取得，由 Elume 編譯，並與鏈上程式碼相符；並非來自 Clear Signing 描述檔案。',
	AbiNamesChannel:
		'函數名稱和參數名稱來自{channel}提供的 ABI，只是採信{channel}的說法（Elume 未有編譯），並非來自 Clear Signing 描述檔案。',
	AbiNamesChannelVia:
		'函數名稱和參數名稱來自{channel}提供的 ABI（即其實現合約{implementation}的 ABI），只是採信{channel}的說法（Elume 未有編譯），並非來自 Clear Signing 描述檔案。',
	AbiTypesFromDatabase:
		'函數的參數類型來自與選擇器相符的簽名數據庫（4byte）：沒有參數名稱，而且其他函數亦可能共用這個選擇器。',
	AbiFromListedCode:
		'函數來自 Elume 所列某個合約的公開簽名；這裡讀到的程式碼，與 Elume 為該合約存檔的程式碼相符。',
	AbiNotDecodedBecause: '這次調用未有解碼：{why}。',
	NotDecodedCheckRunning: '合約檢查仍在進行',
	NotDecodedNoChain: '沒有可用來查詢這個合約的鏈',
	NotCheckedNoChain: '沒有可查詢的鏈',
	SourcesNotCheckedBecause: '未有檢查源代碼：{why}',
	NotCheckedNoCode: '這個地址沒有程式碼',
	NotCheckedUnreadable: '未能讀取程式碼',
	NotCheckedDelegated:
		'這是委託給{delegate}的帳戶（其程式碼是委託標記 0xef0100…）；獲委託合約的源代碼見其本身的卡片',
	NoDescriptorNoCode:
		'在讀取的區塊，這個地址沒有程式碼：那裡不會執行任何函數，所以沒有描述檔案會解讀這次調用',
	NoDescriptorNoneRegistered: '註冊表沒有為這個合約登記描述檔案',
	ReportScope:
		'這是分類，不是安全檢查。報告指出請求的是哪一種簽名、請求字面上包含什麼、被調用程式碼的源代碼和 ABI 從何而來、按該 ABI 解讀的調用參數是什麼、註冊表有 ERC-7730 描述檔案時該描述檔案如何描述這項請求，以及在可以模擬時，按目前狀態執行這項請求會改變什麼。模擬所用的是某一個區塊的狀態，而不是請求日後實際遇到的鏈上狀態，所以風險列表是空的，並不表示這項請求安全。',
	ListLicenceNoneStated: '沒有註明',
	ListLicenceNotStated: '未有註明',
	ListNoteFileNoLicence: '名單檔案沒有註明許可證',
	ListNoteRepoNoLicence: '儲存庫沒有註明許可證',
	ListNoteOfacNightly: '每晚按美國財政部的名單產生',
	ListNoteFrozenSince: '地址檔案自{month}起停止更新',
	ListNoteUserAdded: '在你的設定中加入',
	ListNoneEnabled: '沒有啟用任何名單',
	ListsNoneOfLoaded: '已載入的名單都沒有列出這個地址；未有核對：{missing}',
	ListCouldNotLoad: '未能載入{title}（{why}）',
	BasisTheChannel: '源代碼來源',
	BasisCanonicalAddress:
		'從請求讀取的簽名域驗證合約，是{name}的標準地址（按 Elume 的名單；這條鏈上這個地址的合約是否確實是{name}，這裡未有檢查）',
	BasisSafeTargetCode:
		'目標合約的程式碼：在鏈上讀取，由 Elume 計算哈希，並在 Safe 公開的部署中找到（safe-deployments，每項都已對照主網核對）；調用的 operation 讀自已簽署的訊息',
	BasisPrecompileTable:
		'Elume 的各網絡規則表（simulate/chains.rs）：表中該網絡最新分叉的預編譯合約；以太坊的部分按執行規範中該分叉的定義（0x01–0x0a、EIP-2537 的 BLS12-381 0x0b–0x11、P256VERIFY 0x100），再加上該網絡本身的改動；表中沒有的網絡，只計最初的九個',
	GapSourcifyFailed: 'Sourcify：{why}',
	GapBlockscoutFailed: 'Blockscout：{why}',
	CoversAuthorization: '委託給{delegate}的委託授權（鏈{chain}，Nonce {nonce}）',
	CoversUserOperation: '這個用戶操作（EntryPoint {entry_point}，鏈{chain}）',
	DigestGapNoCalldata:
		'這個調用沒有調用數據（只是普通的轉帳）：ERC-8213 只為非空的調用數據定義 Calldata Digest',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'uint{bits}的最大值',
	ArgBytes: '{n}個字節',
	ArgBytesMaybeCall:
		'{n}個字節；開頭是{selector}，可能是函數選擇器：這可能是一個調用，這裡未有解碼',
	ArgBytesReadBelow: '{n}個字節；解讀見下文',
	SchemaRouterPlan: 'Universal Router 計劃：指令按次序執行',
	ItemParts: '{parts}',
	ItemCallTo: '調用{target}',
	ItemDelegatecallTo: '以 DELEGATECALL 調用{target}',
	ItemStaticcallTo: '以 STATICCALL 調用{target}',
	ItemTheContractItself: '這個合約本身',
	ItemValueWei: '附帶{wei} wei',
	ItemNoCalldata: '沒有調用數據：普通轉帳',
	ItemCalldataTooShort: '{n}個字節的調用數據，太短，不足以指明函數',
	ItemCallsSeeSection: '調用{selector}；見「{section} › 第{n}個調用」一節',
	ItemMayFail: '允許失敗，不會令其餘調用回滾',
	ItemInputDecoded: '輸入按該指令本身的結構解碼',
	ItemSubPlan: '含{n}條指令的子計劃，編號為{number}.n',
	ItemV4Actions: 'V4 操作：{actions}',
	ItemPositionManagerCall: '路由合約發給其倉位管理合約的調用數據，函數{selector}',
	ItemPositionManagerData: '路由合約發給其倉位管理合約的調用數據',
	ItemNotInterpreted: '未有解讀',
	ItemDoesNotDecode: '輸入無法解碼',
	RowWarnAddressName: '未能解析地址名稱',
	RowWarnToken: '未能識別代幣',
	RowWarnChain: '未能取得鏈的資訊',
	RowWarnTimestamp: '未能解析時間戳的值',
	RowWarnNftCollection: '未能解析 NFT 系列名稱',
	RowWarnBlockTimestamp: '未能取得區塊時間戳',
	UntilAllowanceSpentOrRevoked: '直至額度用完或被撤銷',
	UntilRevoked: '直至被撤銷',
	UntilSpentOrRevoked: '直至用完或被撤銷',
	UntilAllowanceDoesNotExpire: '授權額度本身不會到期',
	UntilAnyTime: '隨時',
	UntilNowAndLater: '現在和日後',
	UntilRevokedBy:
		'{whose|AccountYours:直至你撤銷授權|AccountTheSenders:直至發送方撤銷授權|other:直至 Safe 撤銷授權}',
	ExplorerNotKnown: 'Elume 不知道這條鏈有哪個區塊鏈瀏覽器',
	NotStated: '未有寫明',
	ChainSkippedFormat: '這種格式不是 Elume 會解讀的格式，或未能算出其摘要',
	ChainSkippedNoSigner: '請求沒有寫明簽署人，而這些讀取針對的正是簽署人的狀態',
	ChainSkippedNoChain: '請求沒有寫明鏈：請在上方輸入鏈 ID，然後再次檢查',
	CreateByTheTransaction: '由交易本身以 CREATE 建立，發起方為{creator}',
	CreateBy: '由{creator}以 CREATE 建立',
	Create2By: '由{creator}以 CREATE2 建立，salt 為{salt}',
	CreationHow: '{scheme}；初始化程式碼{n}個字節，keccak 為{hash}',
	CreationHowSends: '{scheme}；初始化程式碼{n}個字節，keccak 為{hash}；附帶{wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
