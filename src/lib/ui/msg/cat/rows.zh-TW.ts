/**
 * 核心訊息（rows）：每個 id 的繁體中文（台灣）範本。併入 `ZH_TW`（`../zh-TW.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有對應文字。本檔只由繁體中文（台灣）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_ROWS = {
	ElumeTokenList: 'Elume 的代幣清單（{issuer}）',
	TemplateUnlimitedInEffect: '實際上等於無上限（{amount}）',
	TemplateUsesOwn: '金額以代幣本身回傳的為準',
	TemplateUsesListed: '金額以清單上的為準（不知道代幣本身的小數位數）',
	TemplateSymbolDiffers:
		'{per}列出的代幣符號是{listed}；代幣本身的 symbol() 回傳{own}。兩者並列；{uses}。',
	TemplateDecimalsDiffers:
		'{per}列出的小數位數是{listed}；代幣本身的 decimals() 回傳{own}。兩者並列；{uses}。',
	UnixTimeRaw: 'Unix 時間{n}',
	TemplateSend: '發送{amount}給{to}',
	TemplateSendFrom: '從{from}發送{amount}給{to}',
	TemplateAllow: '授權{spender}動用{amount}',
	TemplateRaise: '將{spender}的授權額度提高{amount}',
	TemplateLower: '將{spender}的授權額度降低{amount}',
	TemplatePermit:
		'提交{owner}的 Permit 簽名，讓{spender}動用{amount}；{deadline|TimeNeverLargest:隨時都可以提交（截止時間：{deadline}）|other:直到{deadline}（含）都可以提交}',
	TemplateSentence: '依{per}：{action}',
	TokenTemplateSays:
		'{sentence}。代幣是清單提供的，函式的意義來自 ERC-20 標準；這個呼叫實際做什麼，由代幣的程式碼決定。',
	TokenTemplateSaysDiffers:
		'{sentence}。代幣是清單提供的，函式的意義來自 ERC-20 標準；這個呼叫實際做什麼，由代幣的程式碼決定；{disagreements}',
	CreatorDiffersCalled:
		'Sourcify 認定{deployer}是部署者（建立合約那筆交易的發送方）；Blockscout 認定{creator}是建立者（實際執行建立的地址，也就是這筆交易呼叫的合約）',
	CreatorDiffersInside:
		'Sourcify 認定{deployer}是部署者（建立合約那筆交易的發送方）；Blockscout 認定{creator}是建立者（在這筆交易內部實際執行建立的地址）',
	ProfileOfDeployer: '部署者{address}：{says}',
	DecodedWithRouterSignature:
		'依 Uniswap 公開的{signature}解碼：這個地址的程式碼，正是 Elume 存檔的 Universal Router {version}程式碼',
	NoCandidateSignatureFits:
		'資料庫中這個選擇器的函式簽名，沒有一個能解讀這些位元組，因此無法顯示參數。',
	SeveralSignaturesFit:
		'{signatures}都能解碼這段 calldata，但結果各不相同。無從得知合約用的是哪一個；這裡顯示第一個。',
	DecodedWithDatabaseSignature:
		'以 4byte.sourcify.dev 的函式簽名解碼，這個資料庫沒有參數名稱。同一個 4 位元組選擇器，可能也屬於其他函式簽名，同樣的位元組會被讀成不同的意思。',
	BytesAfterArguments:
		'參數後面還有{n}位元組：它們不會改變任何已解碼的參數，但被呼叫的合約讀得到（前端介面常在這裡附加推薦碼或 ERC-2771 發送方）',
	RouterCommandsV2:
		'已驗證的原始碼把這個合約命名為 UniversalRouter，因此依 Uniswap 的指令表解讀；這個合約的 ABI 顯示是 v2 或更新版本的路由合約。這個合約的程式碼是否像 Uniswap 一樣處理指令，這裡沒有查核。',
	RouterCommandsUnknownVersion:
		'已驗證的原始碼把這個合約命名為 UniversalRouter，因此依 Uniswap 的指令表解讀；路由合約的版本無法確定，所以只解讀各版本共有的指令。這個合約的程式碼是否像 Uniswap 一樣處理指令，這裡沒有查核。',
	ForwardingRestsOnSignature:
		'{schema}。這個解讀的前提是合約確實照函式簽名行事：實際執行什麼，由合約的程式碼決定。',
	ForwardedDelegatecall:
		'第{n}個呼叫以 delegatecall 呼叫{target}：那段程式碼會帶著這個合約的儲存空間與資金執行，所以這個合約能做的事，那段程式碼都能做。',
	ForwardedDelegatecallItself:
		'第{n}個呼叫以 delegatecall 呼叫合約本身：那段程式碼會帶著這個合約的儲存空間與資金執行，所以這個合約能做的事，那段程式碼都能做。',
	V4ActionsByNameOnly: '{number}. {name}：這裡沒有解碼這些動作的參數。',
	RouterCommandByte: '指令{byte}',
	SchemaMulticall: 'multicall：每一項都是對合約本身的呼叫',
	SchemaMulticallDeadline: '帶截止時間的 multicall：每一項都是對合約本身的呼叫',
	SchemaMulticallBlockHash: '附區塊雜湊檢查的 multicall：每一項都是對合約本身的呼叫',
	SchemaAggregate: 'Multicall aggregate：每一項都是對各自目標的呼叫',
	SchemaTryAggregate: 'Multicall tryAggregate：每一項都是對各自目標的呼叫',
	SchemaAggregate3: 'Multicall3 aggregate3：每一項都是對各自目標的呼叫',
	SchemaAggregate3Value: 'Multicall3 aggregate3Value：每一項都是對各自目標的呼叫，並附帶金額',
	SchemaExecute: '智能帳戶 execute：對目標的一次呼叫，並附帶金額',
	SchemaExecuteBatch: '智能帳戶 executeBatch：每個目標一次呼叫',
	SchemaExecuteBatchValue: '智能帳戶 executeBatch：每個目標一次呼叫，並附帶金額',
	SchemaExecuteBatchItems: '智能帳戶 executeBatch：每一項一次呼叫，並附帶金額',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute：依執行模式決定的呼叫',
	SchemaSafeModule: 'Safe 模組執行：Safe 憑模組的權限發出一次呼叫',
	SchemaMultiSend: 'Safe MultiSend：打包在一起的呼叫，依序逐一執行',
	SchemaSafeExec: 'Safe execTransaction：擁有者的簽名通過驗證後，由 Safe 發出一次呼叫',
	RequestText: '{text}',
	MessageMentions:
		'文字中提到了{what}。訊息簽名本身不會轉移任何東西；驗證方會拿這個簽名做什麼，從請求中無法得知。',
	MentionsAddress: '地址',
	MentionsAmount: '金額',
	MentionsWording: '轉帳或授權的字眼',
	SiweFieldsRead:
		'這則訊息符合登入格式；下方依 EIP-4361 規定的順序列出訊息的欄位。訊息寫明的網域沒有和請求簽名的網站核對過（只有錢包看得到請求簽名的網站）。',
	SiweFieldsNotRead:
		'第一行符合登入格式，但後面幾行不是 EIP-4361 規定的順序（第 2 行是帳戶、第 3 行空白、第 4 行是「URI: 」；或在一行說明文字和一個空行之後，出現在第 6 行），所以沒有讀取訊息的欄位。訊息寫明的網域沒有和請求簽名的網站核對過。',
	SiweDomainIsClaim:
		'訊息聲稱是{domain}請求這個簽名。錢包會拿這個網域和實際請求簽名的網站核對（EIP-4361）；Elume 看不到請求簽名的網站，所以這個網域只是訊息自己的說法。',
	AppDataNoDocumentZero: '無：沒有任何文件的雜湊值是零',
	AppDataZeroIsEmpty:
		'沒有文件可讀：依 CoW 服務自己的慣例，全零的 appData 視為空文件（這不是這筆訂單的簽名本身能證明的）。',
	AppDataNotAtApi:
		'CoW 的 API 沒有這份文件。訂單的 app data 通常是在簽署之後，才隨訂單一起送到 API；這份文件在請求簽名的頁面上。你可以把文件貼到上方（app data 欄位），只要文件的雜湊值等於簽署的 appData，就會採用。',
	AppDataNoneAvailable:
		'沒有取得雜湊值等於簽署 appData 的文件。你可以把文件貼到上方（app data 欄位），只要文件的雜湊值等於簽署的 appData，就會採用。',
	AppDataHooksUndetermined:
		'{why}在讀到雜湊值等於簽署 appData 的文件之前，Hook（在結算前後執行的呼叫）和合作夥伴費用都無法確定；無法確定不等於沒有。',
	AmountLargest: '無上限（uint{bits} 的最大值）',
	AmountUnlimitedInEffect: '{n}：實際上等於無上限（已達 2^128 個原始單位以上）',
	AmountRawUnread: '{n}（原始單位；這裡沒有讀取代幣的小數位數）',
	AmountInTokenUnits: '{amount}（{raw}個原始單位；小數位數{decimals}，依代幣合約的回傳）',
	TokenPerList: '{symbol}，小數位數{decimals}：讀取代幣之前，依 Elume 的代幣清單（{issuer}）',
	TokenSymbolDiffersFromList:
		'{address}回傳的代幣符號是{own}；Elume 的代幣清單（{issuer}）在這條鏈上為這個地址列出的符號是{symbol}。',
	AcceptsLessThanReturned:
		'若以收到的代幣為單位，這個呼叫的{name}只要求至少收到{least}；這次模擬回傳了{returned}。',
	GrantNotNamed: '未寫明',
	GrantFromTheStart: '從一開始（validAfter 為 0）',
	GrantBytes: '{n}位元組',
	GrantTheSigner: '簽署者',
	GrantYes: '是',
	GrantNoRevoked: '否：已撤銷',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: '永不到期：expiry 為 0 表示沒有到期時間',
	GrantExpirationZero: '在設定這項授權的區塊結束時（expiration 為 0）',
	GrantAddressTheSigner: '{address}（簽署者）',
	GrantUniswapXReactor: '{address}（UniswapX 的{reactor}）',
	GrantOfToken: '代幣{token}，數量{amount}',
	GrantGivesAtFirstDecay: '{n}，之後沿著衰減曲線並隨基本費用變動，不會超過最高值',
	GrantGivesAtFirstRising: '{n}，隨著拍賣進行，逐步升到最高值',
	GrantOutput: '代幣{token}，數量至少{amount}，付給{to}',
	GrantOutputStarting: '代幣{token}，數量至少{amount}，付給{to}（起始為{start}）',
	GrantAuction: '從{from}到{to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}，獨家成交；獨家期間的結束時間：{until}|other:{filler}，獨家成交至{until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}，獨占結束時間：{until}；其他人必須讓每項輸出多付{bps}個基點，才能成交|other:{filler}，直到{until}；在此之前，其他人必須讓每項輸出多付{bps}個基點，才能成交}',
	GrantCosigner:
		'{cosigner}：訂單成交時，由它決定拍賣何時進行、誰可以優先成交，也可以改善金額；這些都不在這裡簽署的內容中',
	GrantGasAdjustment: '金額隨基本費用變動，起點為{wei} wei，在上述範圍內',
	GrantValidationContract:
		'{address}，每次成交前都會詢問這個合約：它可以拒絕某次成交，但不能轉移代幣',
	GrantSignedTransfer: '代幣{token}，數量最多{amount}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n}位元組，函式選擇器{selector}',
	SafeDataShort: '{n}位元組（比選擇器還短）',
	SafeOperationInvalid: '{n}：不是有效的操作類型（0 是 CALL，1 是 DELEGATECALL）',
	WhoeverExecutesIt: '實際執行交易的人',
	RefundAtLeastEth:
		'至少 baseGas × Gas 價格 = {wei} wei（若執行者照這個 Gas 價格支付；上限是執行者自己的 Gas 價格），再加上執行用掉的 Gas × Gas 價格，以 ETH 支付',
	RefundAtLeastToken:
		'至少 baseGas × Gas 價格 = 代幣{token}的{n}個原始單位，再加上執行用掉的 Gas × Gas 價格（不受執行者的 Gas 價格限制）',
	SafeRefundPaidTo: '由 Safe 支付給{receiver}：{refund}',
	SafePaysRefund: '執行這筆交易時，Safe 會從自己的資金付給{receiver}{refund}；即使呼叫失敗也照付。',
	SafePaysRefundNamed:
		'執行這筆交易時，Safe 會從自己的資金付給{receiver}{refund}；即使呼叫失敗也照付。接收方已寫在交易中，所以不論誰執行，這筆款項都會付給這個接收方。',
	PaymentsToOthers:
		'有{n}個對價項目付給{to}，而不是掛單方（手續費和版稅是這樣；款項被挪走也是這樣）。',
	RecipientOfItems: '{address}（{n}個項目）',
	AllowanceEmptyReturn: '無法確定：{token}沒有回傳授權額度（回傳為空）',
	BatchCall: '{op}至{to}',
	BatchCallWithValue: '{op}至{to}，{amount}（{wei} wei）',
	BatchCallNoData: '{call}，無資料',
	BatchCallData: '{call}，{n}位元組資料（選擇器{selector}）',
	BatchCallDelegate:
		'{call}，{n}位元組資料（選擇器{selector}）：{to}的程式碼會以 Safe 本身的身分執行（DELEGATECALL），完全掌控 Safe 的儲存空間與資產；這個選擇器在代幣 ABI 中代表的意思並不適用',
	BatchCallDataSays: '{call}，{n}位元組資料（選擇器{selector}）：{effects}',
	SeaportFullOpen: '只能整筆成交，任何人都可以成交',
	SeaportPartialOpen: '可以部分成交，任何人都可以成交',
	SeaportFullRestrictedOfferer:
		'只能整筆成交，有限制：由掛單方成交，或經 zone 同意（zone 可以同意任何人）',
	SeaportPartialRestrictedOfferer:
		'可以部分成交，有限制：由掛單方成交，或經 zone 同意（zone 可以同意任何人）',
	SeaportFullRestrictedZone:
		'只能整筆成交，有限制：由 zone 本身成交，或經 zone 同意，掛單方自己成交也一樣（zone 可以同意任何人）',
	SeaportPartialRestrictedZone:
		'可以部分成交，有限制：由 zone 本身成交，或經 zone 同意，掛單方自己成交也一樣（zone 可以同意任何人）',
	SeaportContractOrder: '合約訂單',
	SeaportUnknownOrderType: '未知',
	SeaportNoConduit: '無：由 Seaport 自己轉移這些項目',
	SeaportThroughConduit: '{key}：項目透過這個 conduit 轉移',
	SeaportItemNative: '原生代幣（在以太坊上是 ETH）',
	SeaportItemCriteria: '{standard}，符合 criteria 根的任一 id',
	SeaportItemUnknown: '未知的項目類型',
	SeaportWei: '{n} wei（{eth}）',
	SeaportAmountMoving: '起始為{start}，結束時變為{end}',
	SeaportItem: '{kind}，代幣{token}，數量{amount}',
	SeaportItemId: '{kind}，代幣{token}，id 或 criteria {id}，數量{amount}',
	SeaportItemTo: '{kind}，代幣{token}，數量{amount}，轉給{to}',
	SeaportItemIdTo: '{kind}，代幣{token}，id 或 criteria {id}，數量{amount}，轉給{to}',
	CowSell: '賣出',
	CowBuy: '買入',
	GrantQuoted: '{text}',
	CowProceedsOwner: '訂單擁有者（receiver 為 0）',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{asset}，數量{amount}',
	OneInchProceedsMaker: '掛單方（receiver 為 0）',
	OneInchNeverExpires: '永不到期（expiration 為 0）',
	OneInchAnyoneFills: '任何人',
	OneInchOnlySuffix: '只有結尾是{suffix}的地址',
	GrantList: '{items}',
	OneInchNoPartialFills: '不允許部分成交',
	OneInchMultipleFills: '允許多次成交',
	OneInchPreInteraction: '成交前呼叫',
	OneInchPostInteraction: '成交後呼叫',
	OneInchEpochManager: 'Epoch 管理檢查',
	OneInchHasExtension: '帶有擴充功能',
	OneInchUsesPermit2: '使用 Permit2',
	OneInchUnwrapsWeth: '將 WETH 解包為 ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label}：{value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}：{value}',
	EthStaysInAccount:
		'會留在帳戶裡：另一個地址轉給這個帳戶的 1 ETH，在呼叫之後仍在帳戶中（探測結果）',
	EthRefusedByAccount:
		'會被拒收：帳戶執行被委託方的程式碼之後，直接轉 1 ETH 給這個帳戶會失敗（探測結果）',
	EthForwardedGone:
		'帳戶執行{delegate}的程式碼之後，另一個地址轉給這個帳戶的 1 ETH 不會留下：這筆 ETH 已不在帳戶中。掃幣合約也有這種行為；誰控制這筆錢的去向，誰就拿到帳戶收到的資產（探測結果）。',
	EthForwardedTo:
		'帳戶執行{delegate}的程式碼之後，另一個地址轉給這個帳戶的 1 ETH 不會留下：這筆 ETH 被轉到{to}。掃幣合約也有這種行為；誰控制這筆錢的去向，誰就拿到帳戶收到的資產（探測結果）。',
	AddressGainedWei: '{address}（+{wei} wei）',
	AnotherAddress: '另一個地址',
	TokensLeaveAccount:
		'假設帳戶持有一些 USDC、USDT 與 WETH：帳戶執行{delegate}的程式碼之後，{callers}呼叫這個帳戶時，{symbols}被轉出了。不需要帳戶的私鑰，帳戶持有的資產就能被拿走（探測結果）。',
	ControllerNamedByCode:
		'{delegate}的程式碼中寫明的{controller}，在沒有帳戶簽名的情況下，透過{through}讓帳戶轉出了 ETH：帳戶一旦執行{delegate}的程式碼，誰控制那個地址，誰就控制帳戶持有的資產（探測結果）。',
	ControllerIsOwner:
		'帳戶登記為擁有者的{controller}，在沒有帳戶簽名的情況下，透過{through}讓帳戶轉出了 ETH：帳戶一旦執行{delegate}的程式碼，誰控制那個地址，誰就控制帳戶持有的資產（探測結果）。',
	OrdersRefused:
		'拒絕：另一個地址透過{tried}要求帳戶轉 1 wei 給它，帳戶沒有照做（探測結果；沒有測試其他函式和呼叫者）',
	OrdersRefusedNamed:
		'拒絕：另一個地址透過{tried}要求帳戶轉 1 wei 給它，帳戶沒有照做；換成被委託方程式碼中寫明的{n}個地址提出要求，帳戶也沒有照做（探測結果；沒有測試其他函式和呼叫者）',
	AnyoneMakesSend:
		'另一個地址在沒有私鑰、也沒有簽名的情況下，透過{through}讓帳戶轉出了 ETH：一旦委託給{delegate}，任何人都能拿走這個帳戶的資產（探測結果）。',
	BatchChangesSafe:
		'這批呼叫中有{n|=1:一個呼叫|other:幾個呼叫}是對 Safe 自己的{names}：{n|=1:這個呼叫|other:這些呼叫}會改變誰控制這個 Safe，或什麼可以代表 Safe 行事。'
} satisfies Partial<Record<MsgKey, Template>>;
