/**
 * 核心訊息（rows）：每個 id 的繁體中文（香港）範本，併入 `ZH_HK`（`../zh-HK.ts`）。
 * 本檔案只由繁體中文（香港）的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_HK_ROWS = {
	ElumeTokenList: 'Elume 的代幣列表（{issuer}）',
	TemplateUnlimitedInEffect: '實際上無上限（{amount}）',
	TemplateUsesOwn: '金額以代幣本身提供的數值為準',
	TemplateUsesListed: '金額以列表提供的數值為準（代幣本身的小數位數未知）',
	TemplateSymbolDiffers:
		'{per}列出的代幣符號是{listed}；代幣本身的 symbol() 傳回{own}。兩者都照列；{uses}。',
	TemplateDecimalsDiffers:
		'{per}列出的代幣小數位數是{listed}；代幣本身的 decimals() 傳回{own}。兩者都照列；{uses}。',
	UnixTimeRaw: 'Unix 時間{n}',
	TemplateSend: '發送{amount}給{to}',
	TemplateSendFrom: '從{from}發送{amount}給{to}',
	TemplateAllow: '允許{spender}動用{amount}',
	TemplateRaise: '把{spender}的授權額度提高{amount}',
	TemplateLower: '把{spender}的授權額度降低{amount}',
	TemplatePermit:
		'提交{owner}的 Permit 簽名，允許{spender}動用{amount}；{deadline|TimeNeverLargest:隨時都可以提交（截止時間：{deadline}）|other:直至{deadline}（包括該時刻）都可以提交}',
	TemplateSentence: '按{per}：{action}',
	TokenTemplateSays:
		'{sentence}。代幣由列表識別，函數的含義由 ERC-20 標準界定；這個調用實際會做什麼，由代幣的程式碼決定。',
	TokenTemplateSaysDiffers:
		'{sentence}。代幣由列表識別，函數的含義由 ERC-20 標準界定；這個調用實際會做什麼，由代幣的程式碼決定；{disagreements}',
	CreatorDiffersCalled:
		'Sourcify 認定{deployer}為部署者（建立合約那筆交易的發送方）；Blockscout 認定{creator}為建立者（實際執行建立的地址，即這筆交易所調用的地址）',
	CreatorDiffersInside:
		'Sourcify 認定{deployer}為部署者（建立合約那筆交易的發送方）；Blockscout 認定{creator}為建立者（在這筆交易內部實際執行建立的地址）',
	ProfileOfDeployer: '部署者{address}：{says}',
	DecodedWithRouterSignature:
		'以 Uniswap 公布的{signature}解碼：這個地址上的程式碼，正是 Elume 為這個地址存檔的 Universal Router {version}程式碼',
	NoCandidateSignatureFits:
		'數據庫中這個選擇器的函數簽名，沒有一個能解讀這些字節，因此無法顯示參數。',
	SeveralSignaturesFit:
		'{signatures}都能解碼這段調用數據，但結果各不相同。無法得知合約實際用的是哪一個；這裡顯示第一個。',
	DecodedWithDatabaseSignature:
		'以 4byte.sourcify.dev 的函數簽名解碼，該處沒有參數名稱。同一個 4 字節選擇器可能屬於其他函數簽名，而這些簽名會把同樣的字節解讀成別的意思。',
	BytesAfterArguments:
		'參數之後還有{n}字節：這些字節不會改變任何已解碼的參數，但被調用的合約可以讀取（前端介面常在這裡附加推薦碼或 ERC-2771 發送方）',
	RouterCommandsV2:
		'按 Uniswap 的指令表解讀，因為已驗證源代碼把這個合約命名為 UniversalRouter；合約的 ABI 顯示這是第 2 版或之後的路由合約。這裡沒有核對合約的程式碼是否像 Uniswap 一樣處理指令。',
	RouterCommandsUnknownVersion:
		'按 Uniswap 的指令表解讀，因為已驗證源代碼把這個合約命名為 UniversalRouter；路由合約的版本未能確定，因此只解讀各版本共有的指令。這裡沒有核對合約的程式碼是否像 Uniswap 一樣處理指令。',
	ForwardingRestsOnSignature:
		'{schema}。這以合約確實按其函數簽名行事為前提：實際執行什麼，由合約的程式碼決定。',
	ForwardedDelegatecall:
		'第{n}個調用以 delegatecall 調用{target}：那段程式碼會以這個合約的儲存內容和資金運行，因此能做這個合約能做的任何事。',
	ForwardedDelegatecallItself:
		'第{n}個調用以 delegatecall 調用合約本身：那段程式碼會以這個合約的儲存內容和資金運行，因此能做這個合約能做的任何事。',
	V4ActionsByNameOnly: '{number}. {name}：這裡沒有解碼這些動作的參數。',
	RouterCommandByte: '指令{byte}',
	SchemaMulticall: 'multicall：每一項都是對合約本身的調用',
	SchemaMulticallDeadline: '附截止時間的 multicall：每一項都是對合約本身的調用',
	SchemaMulticallBlockHash: '附區塊哈希檢查的 multicall：每一項都是對合約本身的調用',
	SchemaAggregate: 'Multicall aggregate：每一項都是對其目標的調用',
	SchemaTryAggregate: 'Multicall tryAggregate：每一項都是對其目標的調用',
	SchemaAggregate3: 'Multicall3 aggregate3：每一項都是對其目標的調用',
	SchemaAggregate3Value: 'Multicall3 aggregate3Value：每一項都是對其目標的調用，並附帶金額',
	SchemaExecute: '智能帳戶 execute：對目標的一個調用，並附帶金額',
	SchemaExecuteBatch: '智能帳戶 executeBatch：每個目標一個調用',
	SchemaExecuteBatchValue: '智能帳戶 executeBatch：每個目標一個調用，並附帶金額',
	SchemaExecuteBatchItems: '智能帳戶 executeBatch：每一項一個調用，並附帶金額',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute：按執行模式組成的調用',
	SchemaSafeModule: 'Safe 模組執行：Safe 憑某個模組的權限發出一個調用',
	SchemaMultiSend: 'Safe MultiSend：緊湊編碼的多個調用，逐一執行',
	SchemaSafeExec: 'Safe execTransaction：擁有人的簽名核對無誤後，由 Safe 發出一個調用',
	RequestText: '{text}',
	MessageMentions:
		'文字中提及{what}。訊息簽名本身不會轉移任何資產；驗證方會如何使用這個簽名，從請求中無法得知。',
	MentionsAddress: '地址',
	MentionsAmount: '金額',
	MentionsWording: '轉帳或授權的字眼',
	SiweFieldsRead:
		'這則訊息符合登入格式；下面按 EIP-4361 規定的次序列出訊息的欄位。訊息所寫的網域，並未與要求簽名的網站核對（只有錢包看得到那個網站）。',
	SiweFieldsNotRead:
		'第一行符合登入格式，但之後各行並非按 EIP-4361 規定的次序（第 2 行是帳戶，第 3 行留空，第 4 行是「URI: 」；如有一行聲明和一個空行，則在第 6 行），因此沒有讀取訊息的欄位。訊息所寫的網域，並未與要求簽名的網站核對。',
	SiweDomainIsClaim:
		'訊息聲稱是{domain}要求這個簽名。錢包會把這個網域與實際要求簽名的網站核對（EIP-4361）；Elume 看不到那個網站，所以這個網域只是訊息本身的說法。',
	AppDataNoDocumentZero: '沒有：沒有任何文件的哈希值為零',
	AppDataZeroIsEmpty:
		'沒有文件可讀：按 CoW 服務本身的慣例，全零的 appData 視為空文件（這筆訂單的簽名本身並未顯示這一點）。',
	AppDataNotAtApi:
		'CoW 的 API 沒有這份文件。訂單的 app data 通常在簽署之後才隨訂單送到 API；要求簽名的頁面持有這份文件。你可以把這份文件貼到上方（app data 欄位）；只要它的哈希值與所簽署的 appData 相符，便會採用。',
	AppDataNoneAvailable:
		'沒有取得哈希值與所簽署 appData 相符的文件。你可以把這份文件貼到上方（app data 欄位）；只要它的哈希值與所簽署的 appData 相符，便會採用。',
	AppDataHooksUndetermined:
		'{why}在讀到哈希值與所簽署 appData 相符的文件之前，Hook（在結算前後執行的調用）和合作夥伴費用都未能確定：並非沒有。',
	AmountLargest: '無上限（uint{bits}的最大值）',
	AmountUnlimitedInEffect: '{n}：實際上無上限（2^128 個原始單位或以上）',
	AmountRawUnread: '{n}（原始單位；這裡沒有讀取代幣的小數位數）',
	AmountInTokenUnits: '{amount}（{raw}個原始單位；按代幣合約的回應，小數位數為{decimals}）',
	TokenPerList: '{symbol}，{decimals}位小數：在讀取代幣之前，按 Elume 的代幣列表（{issuer}）',
	TokenSymbolDiffersFromList:
		'{address}傳回的符號是{own}；Elume 的代幣列表（{issuer}）在這條鏈上為這個地址列出的符號是{symbol}。',
	AcceptsLessThanReturned:
		'如{name}以收到的代幣為單位，這個調用最低可接受{least}；這次模擬得出{returned}。',
	GrantNotNamed: '未有指明',
	GrantFromTheStart: '一開始即生效（validAfter 為 0）',
	GrantBytes: '{n}字節',
	GrantTheSigner: '簽署人',
	GrantYes: '是',
	GrantNoRevoked: '否：已撤銷',
	GrantTrue: '是',
	GrantFalse: '否',
	GrantExpiryZero: '永不到期：expiry 為 0 即沒有到期時間',
	GrantExpirationZero: '寫入這項授權的那個區塊結束時（expiration 為 0）',
	GrantAddressTheSigner: '{address}（簽署人）',
	GrantUniswapXReactor: '{address}（UniswapX 的{reactor}）',
	GrantOfToken: '代幣{token}的{amount}',
	GrantGivesAtFirstDecay: '起初為{n}，之後沿衰減曲線並隨基本費用變動，但不會高於最大值',
	GrantGivesAtFirstRising: '起初為{n}，隨拍賣進行升至最大值',
	GrantOutput: '代幣{token}至少{amount}，付給{to}',
	GrantOutputStarting: '代幣{token}至少{amount}，付給{to}（起始為{start}）',
	GrantAuction: '由{from}至{to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:只限{filler}成交；獨家成交期結束時間：{until}|other:只限{filler}成交，直至{until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}優先成交，獨佔結束時間：{until}；其他人必須把每項輸出多付{bps}個基點才可成交|other:{filler}優先成交，直至{until}；在此之前，其他人必須把每項輸出多付{bps}個基點才可成交}',
	GrantCosigner:
		'{cosigner}：訂單成交時，由它決定拍賣何時進行、誰可優先成交，並可改善各項金額；這些都不在這裡簽署的內容之內',
	GrantGasAdjustment: '金額隨基本費用變動，起點為{wei} wei，並在上述範圍之內',
	GrantValidationContract: '{address}，每次成交前都會被詢問：它可以拒絕某次成交，但不能轉移代幣',
	GrantSignedTransfer: '代幣{token}最多{amount}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n}字節，函數選擇器{selector}',
	SafeDataShort: '{n}字節（比選擇器還短）',
	SafeOperationInvalid: '{n}：不是有效的操作類型（0 為 CALL，1 為 DELEGATECALL）',
	WhoeverExecutesIt: '實際執行交易的人',
	RefundAtLeastEth:
		'至少為 baseGas × Gas 價格 = {wei} wei（假設執行交易的人按這個 Gas 價格支付；所用的 Gas 價格不會高於執行交易的人實際所付的價格），另加執行所用的 Gas × Gas 價格，以 ETH 支付',
	RefundAtLeastToken:
		'至少為 baseGas × Gas 價格 = 代幣{token}的{n}個原始單位，另加執行所用的 Gas × Gas 價格（不受執行交易的人所付的 Gas 價格限制）',
	SafeRefundPaidTo: '由 Safe 付給{receiver}：{refund}',
	SafePaysRefund:
		'執行這筆交易時，Safe 會從自身資金付給{receiver}：{refund}；即使調用失敗，這筆款項仍會支付。',
	SafePaysRefundNamed:
		'執行這筆交易時，Safe 會從自身資金付給{receiver}：{refund}；即使調用失敗，這筆款項仍會支付。接收方已寫在交易內，所以無論由誰執行，款項都會付到那裡。',
	PaymentsToOthers: '有{n}項對價付給{to}，而不是掛單方（手續費和版稅是這樣；挪用資產也是這樣）。',
	RecipientOfItems: '{address}（{n}項）',
	AllowanceEmptyReturn: '未能確定：{token}沒有傳回授權額度（傳回值為空）',
	BatchCall: '向{to}發出{op}',
	BatchCallWithValue: '向{to}發出{op}，附帶{amount}（{wei} wei）',
	BatchCallNoData: '{call}，沒有數據',
	BatchCallData: '{call}，{n}字節數據（選擇器{selector}）',
	BatchCallDelegate:
		'{call}，{n}字節數據（選擇器{selector}）：{to}的程式碼以 Safe 本身的身份運行（DELEGATECALL），完全控制 Safe 的儲存內容和資產；這個選擇器在代幣 ABI 中代表的函數並不適用',
	BatchCallDataSays: '{call}，{n}字節數據（選擇器{selector}）：{effects}',
	SeaportFullOpen: '只限全數成交，任何人都可成交',
	SeaportPartialOpen: '可部分成交，任何人都可成交',
	SeaportFullRestrictedOfferer:
		'只限全數成交，受限制：由掛單方成交，或經 zone 同意（zone 可以同意任何人）',
	SeaportPartialRestrictedOfferer:
		'可部分成交，受限制：由掛單方成交，或經 zone 同意（zone 可以同意任何人）',
	SeaportFullRestrictedZone:
		'只限全數成交，受限制：由 zone 本身成交，或經 zone 同意，掛單方自己成交亦包括在內（zone 可以同意任何人）',
	SeaportPartialRestrictedZone:
		'可部分成交，受限制：由 zone 本身成交，或經 zone 同意，掛單方自己成交亦包括在內（zone 可以同意任何人）',
	SeaportContractOrder: '合約訂單',
	SeaportUnknownOrderType: '未知',
	SeaportNoConduit: '沒有：由 Seaport 自行轉移這些資產',
	SeaportThroughConduit: '{key}：資產經這個 conduit 轉移',
	SeaportItemNative: '原生代幣（以太坊上為 ETH）',
	SeaportItemCriteria: '{standard}，任何符合 criteria 根的 id',
	SeaportItemUnknown: '未知的資產類型',
	SeaportWei: '{n} wei（{eth}）',
	SeaportAmountMoving: '開始時為{start}，結束時變為{end}',
	SeaportItem: '{kind}，代幣{token}，數量{amount}',
	SeaportItemId: '{kind}，代幣{token}，id 或 criteria {id}，數量{amount}',
	SeaportItemTo: '{kind}，代幣{token}，數量{amount}，付給{to}',
	SeaportItemIdTo: '{kind}，代幣{token}，id 或 criteria {id}，數量{amount}，付給{to}',
	CowSell: '賣出',
	CowBuy: '買入',
	GrantQuoted: '{text}',
	CowProceedsOwner: '訂單擁有人（receiver 為 0）',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '資產{asset}的{amount}',
	OneInchProceedsMaker: '掛單方（receiver 為 0）',
	OneInchNeverExpires: '永不到期（expiration 為 0）',
	OneInchAnyoneFills: '任何人',
	OneInchOnlySuffix: '只限以{suffix}結尾的地址',
	GrantList: '{items}',
	OneInchNoPartialFills: '不允許部分成交',
	OneInchMultipleFills: '允許多次成交',
	OneInchPreInteraction: '成交前調用',
	OneInchPostInteraction: '成交後調用',
	OneInchEpochManager: 'epoch 管理器檢查',
	OneInchHasExtension: '附有擴展',
	OneInchUsesPermit2: '使用 Permit2',
	OneInchUnwrapsWeth: '把 WETH 解包為 ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label}：{value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}：{value}',
	EthStaysInAccount: '留在帳戶內：另一個地址發送給帳戶的 1 ETH，在調用之後仍在帳戶內（探測所得）',
	EthRefusedByAccount:
		'被拒收：帳戶運行獲委託方的程式碼後，向帳戶普通轉帳 1 ETH 會失敗（探測所得）',
	EthForwardedGone:
		'帳戶運行{delegate}的程式碼後，在探測中，另一個地址發送給帳戶的 1 ETH 沒有留在帳戶內，而是離開了帳戶。清掃程式（sweeper）正是這樣運作；誰控制這筆資金的去向，誰就會得到帳戶收到的資產（探測所得）。',
	EthForwardedTo:
		'帳戶運行{delegate}的程式碼後，在探測中，另一個地址發送給帳戶的 1 ETH 沒有留在帳戶內，而是轉到了{to}。清掃程式（sweeper）正是這樣運作；誰控制這筆資金的去向，誰就會得到帳戶收到的資產（探測所得）。',
	AddressGainedWei: '{address}（+{wei} wei）',
	AnotherAddress: '另一個地址',
	TokensLeaveAccount:
		'假設帳戶持有一些 USDC、USDT 和 WETH：帳戶運行{delegate}的程式碼後，{callers}調用它時，{symbols}被轉出帳戶：不需要帳戶的私鑰，它持有的資產就能被取走（探測所得）。',
	ControllerNamedByCode:
		'{delegate}的程式碼所指定的{controller}，在沒有帳戶簽名的情況下，透過{through}令帳戶發送了 ETH：帳戶一旦運行{delegate}的程式碼，誰控制那個地址，誰就控制帳戶持有的資產（探測所得）。',
	ControllerIsOwner:
		'帳戶指定為擁有人的{controller}，在沒有帳戶簽名的情況下，透過{through}令帳戶發送了 ETH：帳戶一旦運行{delegate}的程式碼，誰控制那個地址，誰就控制帳戶持有的資產（探測所得）。',
	OrdersRefused:
		'拒絕：一個不是這個帳戶的地址透過{tried}要求帳戶發送 1 wei 給它，帳戶沒有照做（探測所得；未有嘗試其他函數和調用方）',
	OrdersRefusedNamed:
		'拒絕：一個不是這個帳戶的地址透過{tried}要求帳戶發送 1 wei 給它，帳戶沒有照做；由獲委託方程式碼所指定的{n}個地址提出同樣要求，帳戶亦沒有照做（探測所得；未有嘗試其他函數和調用方）',
	AnyoneMakesSend:
		'一個不是這個帳戶、沒有私鑰也沒有簽名的地址，透過{through}令帳戶發送了 ETH：一旦委託給{delegate}，帳戶的資產任何人都可以取走（探測所得）。',
	BatchChangesSafe:
		'這批調用中有調用指向 Safe 本身的{n|=1:函數{names}|other:{n}個函數{names}}：調用{n|=1:這個函數|other:這些函數}會改變誰控制這個 Safe，或什麼可以代表 Safe 行事。'
} satisfies Partial<Record<MsgKey, Template>>;
