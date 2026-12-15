/**
 * 核心訊息（fields）：每個 id 的繁體中文（台灣）範本。併入 `ZH_TW`（`../zh-TW.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有譯文。本檔只由 zh-TW 的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_FIELDS = {
	StatePosFirst: '緊接在區塊{block}第一筆交易（索引 0）之前：區塊{parent}之後的狀態（{hash}）',
	StatePosApplied:
		'緊接在區塊{block}第{nth}筆交易（索引{index}）之前：區塊{parent}之後的狀態（{hash}），加上這個區塊中較早的{index}筆交易',
	StatePosNotApplied:
		'區塊{parent}之後的狀態（{hash}），不含區塊{block}中較早的{index}筆交易（這是第{nth}筆交易，索引{index}）',
	StatePosRunIn: '區塊{parent}之後的狀態（{hash}），在區塊{block}中執行',
	StatePosAfter: '區塊{parent}之後的狀態（{hash}）',
	AbiNamesReproduced:
		'函式和參數名稱來自原始碼的 ABI：原始碼取自{channel}，在這裡編譯，並與鏈上的程式碼相符；不是來自 Clear Signing 描述檔。',
	AbiNamesReproducedVia:
		'函式和參數名稱來自原始碼的 ABI（它的實作合約{implementation}的 ABI）：原始碼取自{channel}，在這裡編譯，並與鏈上的程式碼相符；不是來自 Clear Signing 描述檔。',
	AbiNamesChannel:
		'函式和參數名稱來自{channel}提供的 ABI，採信{channel}的說法（沒有在這裡編譯）；不是來自 Clear Signing 描述檔。',
	AbiNamesChannelVia:
		'函式和參數名稱來自{channel}提供的 ABI（它的實作合約{implementation}的 ABI），採信{channel}的說法（沒有在這裡編譯）；不是來自 Clear Signing 描述檔。',
	AbiTypesFromDatabase:
		'函式的參數型別來自與選擇器相符的簽名資料庫（4byte）：沒有參數名稱，而且其他函式也可能使用同一個選擇器。',
	AbiFromListedCode:
		'函式來自 Elume 清單上某個合約公開的函式簽名；這裡的程式碼與為它存檔的程式碼相符。',
	AbiNotDecodedBecause: '這個呼叫沒有解碼：{why}。',
	NotDecodedCheckRunning: '合約查核還沒完成',
	NotDecodedNoChain: '沒有可以查找這個合約的鏈',
	NotCheckedNoChain: '沒有可以查找的鏈',
	SourcesNotCheckedBecause: '未查核原始碼：{why}',
	NotCheckedNoCode: '這個地址上沒有程式碼',
	NotCheckedUnreadable: '讀不到程式碼',
	NotCheckedDelegated:
		'這是委託給{delegate}的帳戶（它的程式碼是委託標記 0xef0100…）：被委託方的原始碼在它自己的卡片上',
	NoDescriptorNoCode:
		'在讀取的區塊上，這個地址沒有程式碼：呼叫它不會執行任何函式，所以沒有描述檔會解讀這個呼叫',
	NoDescriptorNoneRegistered: '註冊表中沒有這個合約的描述檔',
	ReportScope:
		'這是分類，不是安全檢查。它說明：請求的是哪一種簽名、請求字面上包含什麼、被呼叫的程式碼的原始碼和 ABI 從哪裡來、依這份 ABI 解出的參數是什麼、註冊表中有 ERC-7730 描述檔時描述檔怎麼說明這筆請求，以及可以模擬時，依目前狀態執行會改變什麼。模擬依據的是那個區塊的狀態，不是這筆請求實際上鏈時會遇到的鏈上狀態；因此，即使這裡沒有列出任何風險，也不代表這筆請求是安全的。',
	ListLicenceNoneStated: '沒有寫明任何授權條款',
	ListLicenceNotStated: '未寫明',
	ListNoteFileNoLicence: '清單檔案沒有寫明授權條款',
	ListNoteRepoNoLicence: '儲存庫沒有寫明授權條款',
	ListNoteOfacNightly: '每晚依美國財政部的名單產生',
	ListNoteFrozenSince: '地址檔案自{month}起不再更新',
	ListNoteUserAdded: '在你的設定中新增',
	ListNoneEnabled: '沒有啟用任何清單',
	ListsNoneOfLoaded: '不在任何已載入的清單上；未查核：{missing}',
	ListCouldNotLoad: '{title}無法載入（{why}）',
	BasisTheChannel: '原始碼來源',
	BasisCanonicalAddress:
		'簽名域的驗證合約（從請求讀取）是{name}的標準地址（依 Elume 的清單；這條鏈上這個地址的合約是否真的是{name}，這裡沒有查核）',
	BasisSafeTargetCode:
		'目標的程式碼，在鏈上讀取、在這裡計算雜湊，並在 Safe 公開的部署中找到（safe-deployments，每一筆都與主網核對過）；呼叫的操作類型從簽署的訊息讀取',
	BasisPrecompileTable:
		'Elume 的各網路規則表（simulate/chains.rs）：該網路在表中最新分叉的預編譯合約；以太坊的部分依執行規格中該分叉的定義（0x01–0x0a、EIP-2537 的 BLS12-381 0x0b–0x11、P256VERIFY 0x100），再加上該網路自己的變更；表中沒有的網路，只有最初的九個',
	GapSourcifyFailed: 'Sourcify：{why}',
	GapBlockscoutFailed: 'Blockscout：{why}',
	CoversAuthorization: '委託給{delegate}的授權（鏈{chain}，Nonce {nonce}）',
	CoversUserOperation: '這個使用者操作（EntryPoint {entry_point}，鏈{chain}）',
	DigestGapNoCalldata:
		'這個呼叫沒有 calldata（是一筆單純的轉帳）：ERC-8213 只為非空的 calldata 定義 Calldata Digest',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'uint{bits} 的最大值',
	ArgBytes: '{n}位元組',
	ArgBytesMaybeCall:
		'{n}位元組；開頭是{selector}，可能是函式選擇器：這可能是一個呼叫，這裡沒有解碼',
	ArgBytesReadBelow: '{n}位元組；解讀見下方',
	SchemaRouterPlan: 'Universal Router 計畫：指令依序執行',
	ItemParts: '{parts}',
	ItemCallTo: '呼叫{target}',
	ItemDelegatecallTo: '以 delegatecall 呼叫{target}',
	ItemStaticcallTo: '以 staticcall 呼叫{target}',
	ItemTheContractItself: '這個合約自己',
	ItemValueWei: '金額{wei} wei',
	ItemNoCalldata: '沒有 calldata：單純的轉帳',
	ItemCalldataTooShort: '{n}位元組的 calldata，太短，不足以指明函式',
	ItemCallsSeeSection: '呼叫{selector}；見「{section} › 第{n}個呼叫」一節',
	ItemMayFail: '允許失敗，不會讓其餘呼叫回滾',
	ItemInputDecoded: '輸入依這條指令自己的格式解碼',
	ItemSubPlan: '含{n}條指令的子計畫，編號為{number}.n',
	ItemV4Actions: 'V4 動作：{actions}',
	ItemPositionManagerCall: '路由合約傳給其部位管理合約的 calldata，函式{selector}',
	ItemPositionManagerData: '路由合約傳給其部位管理合約的 calldata',
	ItemNotInterpreted: '未解讀',
	ItemDoesNotDecode: '輸入無法解碼',
	RowWarnAddressName: '無法解析地址名稱',
	RowWarnToken: '無法解析代幣',
	RowWarnChain: '無法解析鏈的資訊',
	RowWarnTimestamp: '無法解析時間戳記的值',
	RowWarnNftCollection: '無法解析 NFT 系列名稱',
	RowWarnBlockTimestamp: '無法解析區塊時間戳記',
	UntilAllowanceSpentOrRevoked: '直到授權額度用完或被撤銷',
	UntilRevoked: '直到被撤銷',
	UntilSpentOrRevoked: '直到用完或被撤銷',
	UntilAllowanceDoesNotExpire: '授權額度本身不會到期',
	UntilAnyTime: '任何時候',
	UntilNowAndLater: '現在和之後',
	UntilRevokedBy:
		'{whose|AccountYours:直到你撤銷|AccountTheSenders:直到發送方撤銷|other:直到 Safe 撤銷}',
	ExplorerNotKnown: 'Elume 不知道這條鏈的區塊鏈瀏覽器',
	NotStated: '未寫明',
	ChainSkippedFormat: '不是 Elume 會解讀的格式，或無法算出它的摘要',
	ChainSkippedNoSigner: '請求沒有寫明簽署者，而這些讀取查的正是簽署者的狀態',
	ChainSkippedNoChain: '請求沒有指定鏈：在上方輸入鏈 ID，再重新檢查',
	CreateByTheTransaction: '由交易本身以 CREATE 建立，發起方是{creator}',
	CreateBy: '由{creator}以 CREATE 建立',
	Create2By: '由{creator}以 CREATE2 建立，salt {salt}',
	CreationHow: '{scheme}；初始化程式碼{n}位元組，keccak {hash}',
	CreationHowSends: '{scheme}；初始化程式碼{n}位元組，keccak {hash}；轉入{wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;
