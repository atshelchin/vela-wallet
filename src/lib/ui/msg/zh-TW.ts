/**
 * 每個訊息 id 的繁體中文（台灣）（core round 24）：寫給使用錢包的台灣讀者，句子短、語氣平實，用詞依術語表。
 * 意思與核心的英文範本完全一致：讀到了什麼、沒有查核什麼、是誰的說法、什麼無法確定，不加強也不減弱；
 * 槽位名稱與它相同（`msg.spec.ts` 比對）。槽位兩側不手動加空格（排版處理）；引文由渲染器加上引號，範本不另加。
 */
import type { Templates } from './types.ts';
import { ZH_TW_CONTRACTS } from './cat/contracts.zh-TW.ts';
import { ZH_TW_SIMULATION } from './cat/simulation.zh-TW.ts';
import { ZH_TW_REPORT } from './cat/report.zh-TW.ts';
import { ZH_TW_BASIS } from './cat/basis.zh-TW.ts';
import { ZH_TW_TITLES } from './cat/titles.zh-TW.ts';
import { ZH_TW_ROWS } from './cat/rows.zh-TW.ts';
import { ZH_TW_SIGNATURE } from './cat/signature.zh-TW.ts';
import { ZH_TW_FIELDS } from './cat/fields.zh-TW.ts';

export const ZH_TW = {
	...ZH_TW_CONTRACTS,
	...ZH_TW_SIMULATION,
	...ZH_TW_REPORT,
	...ZH_TW_SIGNATURE,
	...ZH_TW_ROWS,
	...ZH_TW_BASIS,
	...ZH_TW_TITLES,
	...ZH_TW_FIELDS,
	// --- 請求 ---
	MethodNotStated: '未寫明：請求沒有 JSON-RPC 外層結構',
	EnvelopeReadAsBatch:
		'無：它有{fields}，因此當作 wallet_sendCalls 的參數（一批呼叫，EIP-5792）讀取',
	UnknownObjectFields:
		'這個物件沒有 "method"，也不是交易（{{"to", "data", "value", …}}）、一批呼叫（wallet_sendCalls：{{"calls", …}}）、EIP-712 結構化資料（{{"types", "primaryType", "domain", "message"}}）、ERC-4337 使用者操作（{{"sender", "nonce", "callData", …}}），也不是 Safe 匯出的 Safe 交易。它的欄位：{fields}。',
	ChosenChainDiffers:
		'請求寫的是鏈{request}，你選的是鏈{chosen}。這裡依請求寫的鏈{request}讀取和模擬，錢包也會在這條鏈上送出它。',
	// --- 一批呼叫（EIP-5792） ---
	BatchNoCalls: '這批呼叫是空的：「calls」裡沒有任何呼叫。',
	BatchCallsNotList: '「calls」必須是一份呼叫清單。',
	BatchCallNotObject: '第{call}個呼叫不是含有「to」、「data」或「value」的物件。',
	BatchCallEmpty:
		'第{call}個呼叫既沒有接收方（「to」），也沒有資料（「data」）：沒有可以送出的內容。',
	BatchAtomicNotBool: '「atomicRequired」只能是 true 或 false。',
	BatchChainsDiffer: '這些呼叫寫的鏈不同（{first}和{second}）；一筆請求只會在一條鏈上送出。',
	BatchUnknownField:
		'它有「calls」，像是一批呼叫（wallet_sendCalls），但還有一批呼叫不會有的「{field}」。',
	BatchPreparedCalls:
		'它有「calls」和「key」：這是 ERC-7836 的 wallet_prepareCalls，用來準備之後才簽署的呼叫；Elume 目前還不讀取這種請求。',
	BatchAtomic: '錢包必須一次執行這{n}個呼叫：不是全部生效，就是全部不生效，中間不會插入其他交易。',
	BatchNotAtomic: '錢包可以逐一送出這{n}個呼叫：若其中一個失敗，排在它前面的呼叫可能已經生效。',
	BatchAtomicityNotStated: '請求沒有說明這些呼叫是否必須一次執行。',
	BatchExecutionUndetermined:
		'錢包如何執行這批呼叫（透過帳戶自己的程式碼合成一筆交易，或拆成幾筆交易），由錢包和帳戶決定，而不是由這筆請求決定。',
	BatchVersionUnknown: '{version}：不是 Elume 認得的版本（1.0、2.0.0）；它的欄位依 2.0.0 讀取',
	CapabilityPaymaster:
		'手續費可能由別人支付：請求要求錢包使用{host}的代付服務（ERC-7677）。由誰支付、條件為何，是錢包和該服務之間的事；這部分沒有模擬。',
	CapabilityPaymasterNoHost:
		'手續費可能由別人支付：請求要求錢包使用代付服務（ERC-7677）。由誰支付、條件為何，是錢包和該服務之間的事；這部分沒有模擬。',
	CapabilityOptional: '請求要求錢包功能{name}，並標為選用：不支援的錢包可以忽略它。',
	CapabilityRequired:
		'請求要求錢包必須具備功能{name}：不支援的錢包必須拒絕整筆請求（EIP-5792）。這個功能會做什麼，這裡未納入模擬。',
	BatchRunInOrder: '這些呼叫依序模擬；每個呼叫都會看到前面的呼叫造成的變化。',
	BatchRunAccountNoCode:
		'模擬成這個帳戶依序送出的{n}筆交易；每個呼叫的發送方（msg.sender）都是這個帳戶。錢包若要一次執行它們，得先升級這個帳戶（EIP-7702）；這項升級不在這筆請求中，也沒有模擬。',
	BatchRunAccountDelegated:
		'這個帳戶執行委託給{delegate}的程式碼。這裡把各個呼叫當作由帳戶直接送出來執行；錢包實際會經過的那段程式碼沒有執行，它可能加上這裡沒有顯示的檢查或效果。',
	BatchRunAccountContract:
		'這個帳戶是合約（智能帳戶）。這裡把每個呼叫當作由它自己送出來執行；實際上是由它自己的程式碼執行這些呼叫，可能加上這裡沒有顯示的檢查、費用或效果。',
	BatchRunAccountNotRead:
		'每個呼叫都當作由帳戶自己依序送出來執行（msg.sender 和 tx.origin 都是這個帳戶）。這個帳戶是一般帳戶、已委託的帳戶還是合約，沒有讀取：智能帳戶，或使用 EIP-7702 的錢包，會透過程式碼執行一批呼叫，而那段程式碼可能加上這裡沒有顯示的檢查或效果。',
	BatchCapabilitiesNotRun: '請求要求的錢包功能（{names}）沒有執行。',
	RunStoppedInBuiltin:
		'執行停在{address}內：這個地址的程式碼在這個網路上代表一項內建功能，而 Elume 不會執行它。無法判定成功或失敗，所以不顯示任何效果。',
	RunStoppedInNamedBuiltin:
		'執行停在{address}內，它在這個網路上是{builtin}：一項 Elume 不會執行的內建功能。無法判定成功或失敗，所以不顯示任何效果。',
	RunStoppedAtReservedAddress:
		'執行呼叫了{address}：這個地址沒有程式碼，也不是以太坊的預編譯合約；在這個網路上它可能是一項內建功能，而 Elume 不會執行它。無法判定成功或失敗，所以不顯示任何效果。',
	RunUsedAbsentOpcode:
		'執行用到了{opcode}，但這個網路沒有這個操作碼；Elume 是依以太坊的規則執行它的。無法判定成功或失敗，所以不顯示任何效果。',
	RunReadUnknownValue:
		'執行讀取了{opcode}，而 Elume 不知道它在這個網路上的值。無法判定成功或失敗，所以不顯示任何效果。',
	RunOutcomeInconclusive: '無法確定：既不算成功，也不算失敗',
	RunOutcomeNotRun: '未執行：前面的呼叫沒有成功',
	RunOutcomeSucceeds: '成功',
	RunUsedOpcodeNotModelled:
		'執行用到了帶有金額的{opcode}，這個網路會用自己的方式檢查並記錄它；Elume 沒有把這一點納入模擬。無法判定成功或失敗，所以不顯示任何效果。',
	RunReadL1BlockHash:
		'執行讀取了 BLOCKHASH：在這個網路上，它回傳的是 ArbOS 記錄的以太坊區塊雜湊；Elume 沒有把這一點納入模擬。無法判定成功或失敗，所以不顯示任何效果。',
	RunUsedMissingNativeCoin:
		'執行轉移或讀取了原生代幣，但這個網路沒有原生代幣：它會拒絕帶有金額的轉帳，並把所有餘額都讀成 0。無法判定成功或失敗，所以不顯示任何效果。',
	RunPrecompileInputTooLarge:
		'執行時傳給預編譯合約{address}的輸入有{length}位元組，超過這個網路對這個預編譯合約的上限（{max}位元組）：在鏈上可能會失敗，但 Elume 的執行不會。無法判定成功或失敗，所以不顯示任何效果。',
	RunValueRefused:
		'執行向{address}轉入或從它轉出原生 USDC，而這個網路會拒絕這麼做（零地址，或在它封鎖清單上的帳戶）。無法判定成功或失敗，所以不顯示任何效果。',
	RunBelowReserve:
		'執行讓{address}花掉 MON 之後只剩不到 10 MON，Monad 的保留餘額規則可能因此讓交易回滾。無法判定成功或失敗，所以不顯示任何效果。',
	RunGasAboveUnconfirmedCap:
		'請求提供{gas} Gas，超過 Elume 假定這個網路單筆交易允許的{cap}；這個上限沒有與該網路的資料來源核對確認：網路會不會拒絕它，無法得知。無法判定成功或失敗，所以不顯示任何效果。',
	NetworkRules:
		'{network}在這個區塊上的自有規則，依 Elume 的規則表：{fork}，建立在以太坊的{spec}規則之上。這裡未納入模擬：{gaps}。',
	NetworkRulesComplete:
		'{network}在這個區塊上的自有規則，依 Elume 的規則表：{fork}，建立在以太坊的{spec}規則之上。規則表列出的差異都已納入模擬。',
	NetworkRulesReplayed:
		'{network}在這個區塊上的自有規則，依 Elume 的規則表：{fork}，建立在以太坊的{spec}規則之上。抽樣的{n}筆該網路交易，依它自己的追蹤資料重新執行（2026 年 11 月），每一筆的執行結果、執行 Gas、事件日誌和狀態變化都與鏈上相同（手續費除外）。這裡未納入模擬：{gaps}。',
	NetworkRulesBuiltinsReplayed:
		'{network}在這個區塊上的自有規則，依 Elume 的規則表：{fork}，建立在以太坊的{spec}規則之上，並在這裡執行該網路的原生代幣內建功能。抽樣的{n}筆該網路交易（整個區塊，2026 年 11 月抽樣），與鏈上的交易收據對照重新執行，每一筆的執行結果、Gas 用量和事件日誌都相同，每個帳戶在區塊結束時的原生代幣餘額也相符（手續費除外）。這裡未納入模擬：{gaps}。',
	NetworkRulesBuiltinsUnreplayed:
		'{network}在這個區塊上的自有規則，依 Elume 的規則表：{fork}，建立在以太坊的{spec}規則之上，並在這裡執行該網路的原生代幣內建功能；執行它們的程式碼只與測試網的交易收據對照重新執行過，沒有與這個網路本身對照。這裡未納入模擬：{gaps}。',
	NetworkRulesUnknown:
		'以太坊目前的規則（{fork}，建立在{spec}之上）：Elume 不知道鏈{chain}的規則，所以在兩者不同之處（Gas 成本、手續費、內建功能、區塊數值讀出的內容），顯示的結果可能不是該網路實際會發生的。',
	NetworkRulesUnknownAtBlock:
		'以太坊目前的規則（{fork}，建立在{spec}之上）：Elume 的規則表只有{network}從較晚區塊開始的規則，所以在兩者不同之處，顯示的結果可能不是該網路當時實際發生的。',
	RulesUnconfirmed:
		'這些沒有與{network}自己的資料來源核對確認，因此執行結果可能在以下幾處與鏈上不同：{items}。',
	// --- 其他句子嵌入的片段 ---
	InCode: '{ident}',
	// --- ERC-7730 呈現 ---
	DescriptorInRegistry: '官方註冊表中的{path}',
	DescriptorInRegistryViaImplementation:
		'官方註冊表中的{path}，綁定的是代理合約的實作合約（見合約查核）',
	DescriptorNoneFoundNoReason: '沒有找到',
	DescriptorNoneForAddress: '沒有找到：沒有鏈{chain}上地址{address}的描述檔',
	DescriptorNoneUnsupportedDomain:
		'沒有查找：只有簽名域含 chainId 和 verifyingContract 的 EIP-712 訊息才會查找描述檔',
	RenderedWithErc20Template:
		'註冊表中沒有這個合約的描述檔，但函式選擇器是 ERC-20 的，所以參數以 ERC-20 呼叫的形式顯示。選擇器只有 4 個位元組：這個合約是否像標準代幣一樣運作，沒有確認。',
	TemplateSaysWithFields:
		'「{intent}」，欄位見下方：這是依選擇器對應的 ERC-20 函式解出的參數。這個呼叫實際會做什麼，由合約的程式碼決定。',
	TemplateSays:
		'「{intent}」：這是依選擇器對應的 ERC-20 函式解出的參數。這個呼叫實際會做什麼，由合約的程式碼決定。',
	DescriptorSaysWithFieldsAttested:
		'「{intent}」，欄位見下方。這是描述檔作者的說法，對應到請求的參數上；它不是從合約的程式碼得出的，但有你信任的審計方為這份描述檔出具證明。',
	DescriptorSaysAttested:
		'「{intent}」。這是描述檔作者的說法，對應到請求的參數上；它不是從合約的程式碼得出的，但有你信任的審計方為這份描述檔出具證明。',
	DescriptorSaysWithFields:
		'「{intent}」，欄位見下方。這是描述檔作者的說法，對應到請求的參數上；它不是從合約的程式碼得出的，也沒有你信任的審計方為它出具證明。',
	DescriptorSays:
		'「{intent}」。這是描述檔作者的說法，對應到請求的參數上；它不是從合約的程式碼得出的，也沒有你信任的審計方為它出具證明。',
	NamesShownForAddresses:
		'代幣的名稱和符號來自代幣合約本身，ENS 名稱來自經過正向核對的反向紀錄：合約可以替自己取任何名字。每個名稱旁邊都會顯示地址。',
	DescriptorAttested:
		'{auditor}為這份描述檔出具了證明（UID {uid}）：簽名還原出的是這個審計方，簽署內容涵蓋這裡呈現的描述檔雜湊，而且在 EAS 上沒有被撤銷',
	NoTrustedAuditors:
		'你的設定中還沒有任何審計方，所以沒有查核是否有人為這份描述檔出具證明。請把這裡的呈現當作預覽：加入審計方的地址，就會查核它的證明。',
	DescriptorKeyDiffers:
		'它的格式鍵是{key}，已驗證 ABI 中的函式是{abi}：選擇器相同、型別不同，所以描述檔用錯誤的型別顯示了這些位元組。',
	RenderingMisreads: '{path}：描述檔引擎讀出的是{shown}，嚴格解碼讀出的是{strict}。',
	UnshownArgumentsInMessage:
		'訊息中有{paths}，但描述檔既沒有顯示{n|=1:它|other:它們}，也沒有把{n|=1:它|other:它們}標為隱藏。',
	UnshownArgumentsInCall:
		'呼叫中有{paths}，但描述檔既沒有顯示{n|=1:它|other:它們}，也沒有把{n|=1:它|other:它們}標為隱藏；合約查核中解出的參數會全部列出。',
	CoverageButTrailing:
		'{whole}的每個參數都已顯示，或已由描述檔標為隱藏；但參數之後還有{bytes}位元組，任何呈現方式都不會顯示',
	TrailingBytesNoRendering:
		'calldata 在呈現讀取的所有參數之後還多了{bytes}位元組：這個地址上的程式碼讀得到這些資料，但這裡沒有任何地方顯示內容。',
	CoverageComplete: '{whole}的每個參數都已顯示，或已由描述檔標為隱藏',
	HiddenOnPurpose: '{paths}：描述檔作者標為永不顯示，認為不值得顯示。',
	// --- 卡片：程式碼、原始碼、名稱、資料 ---
	CardHasCode: '{address}：有程式碼',
	CardNoCode: '{address}：沒有程式碼',
	HasCode: '有程式碼',
	NoCode: '沒有程式碼',
	SourcesReproduced: '原始碼已在這裡重現',
	ChannelServesSources: '{channel}提供已驗證的原始碼',
	NoVerifiedSources: '沒有找到已驗證的原始碼',
	SourcesNotCheckedNoCode: '未查核原始碼：這個地址上沒有程式碼',
	SourcesNotCheckedUnreadable: '未查核原始碼：讀不到程式碼',
	SourcesNotCheckedDelegated:
		'未查核原始碼：這是委託給{delegate}的帳戶（它的程式碼是委託標記 0xef0100…）：被委託方的原始碼在它自己的卡片上',
	Name: '{name}',
	ProfileNotAskedNoExplorer: '未查詢：Elume 不知道這條鏈有哪個區塊鏈瀏覽器',
	ProfileAskedNoAnswerYet: '已查詢（{url}），尚未回覆',
	ProfileAnswered: '已回覆（{url}）',
	ProfileAskedNoUsableAnswer: '已查詢（{url}），沒有可用的回覆',
	ProfileAskedHttp: '已查詢（{url}），沒有可用的回覆：HTTP {status}',
	// --- 清單 ---
	OnBlockList: '這個地址在{title}上，這是{publisher}發布的封鎖清單（清單中的條目：{entry}）',
	TokenListNamesTokenWithDecimals:
		'{publisher}的清單{title}把這個地址列為代幣{token}（{decimals}位小數）',
	TokenListNamesTokenWithDecimalsS:
		'{publisher}的清單{title}把這個地址列為代幣{token}（{decimals}位小數）',
	TokenListNamesToken: '{publisher}的清單{title}把這個地址列為代幣{token}',
	TokenListNamesTokenS: '{publisher}的清單{title}把這個地址列為代幣{token}',
	AllowListNames: '{publisher}的清單{title}把這個地址列為{entry}',
	AllowListNamesS: '{publisher}的清單{title}把這個地址列為{entry}',
	OnNoList: '不在任何清單上',
	ListNotLoaded: '未查核：{title}無法載入（{why}）',
	ListNotFetchedYet: '尚未取得',
	ListNotFetchedForChain: '沒有取得鏈{chain}的部分',
	ListTooManyEntries: '超過{n}個條目',
	ListFileHttp: '{file}：HTTP {status}',
	ListFileTooLarge: '{file}：超過檔案大小上限',
	ListFileNotJson: '{file}：不是 JSON',
	ListFileFailed: '{file}：{reason}',
	// --- 摘要值（digest） ---
	DigestOf: '{digest}（{covers}）',
	CoversCalldataTo: 'calldata（發送至{to}），{bytes}位元組',
	CoversCalldataCreation: 'calldata（建立合約），{bytes}位元組',
	CoversCallTo: '第{n}個呼叫（發送至{to}），{bytes}位元組',
	CoversCallCreation: '第{n}個呼叫（建立合約），{bytes}位元組',
	CoversTypedData: '結構化資料',
	CoversMessage: '訊息，{bytes}位元組',
	// --- 時間 ---
	TimeAt: '{time}（{unix}）',
	TimeLargestDate: '{time}（{unix}，uint{bits}的最大值：這是一個日期，不是永不過期）',
	TimeNeverLargest: '永不（uint{bits}的最大值）',
	TimeNeverInPractice: '{time}（{unix}）：實際上等於永不',
	TimeBeyond9999: '{n}，超過西元 9999 年：實際上等於永不',
	// --- 依選擇器判讀的呼叫所授予的權限 ---
	RawUnitsUnlimitedInEffect: '{n}，實際上等於無上限（2^128 個原始單位以上）',
	RawUnits: '{n}個原始單位',
	ExpiresEndOfBlock: '設定它的那個區塊結束時（expiration 為 0）',
	Permit2At: 'Permit2（{address}）',
	NotPermit2At: '{address}（有 Permit2 的函式，但不是 Permit2 的標準地址）',
	DelegateScopeComet:
		'在 Compound III（Comet；allow 位於它的 CometExt 擴充合約）中，管理者可以提領和轉出帳戶的基礎資產與抵押品，也能以這個帳戶借款（Comet 的 hasPermission）。',
	DelegateScopeMorpho:
		'在 Morpho Blue 中，獲得授權的地址可以替帳戶提領、借款和提領抵押品（Morpho 的 _isSenderAuthorized）。',
	DelegateScopeAave:
		'在 Aave V3 中，被委託方可以用委託方的信用借款，最多到簽署的數額（信用委託）：債務屬於委託方。',
	DelegateScopeUnknown:
		'被委託方在這個合約裡能做什麼（借款、贖回、移動部位），由合約的程式碼決定。',
	SetsAllowance:
		'把{spender}可動用發送方代幣（合約{contract}）的授權額度設為{amount}：之後{spender}隨時可以轉走這些代幣，直到額度用完或被撤銷。',
	RaisesAllowance:
		'把{spender}可動用發送方代幣（合約{contract}）的授權額度提高{amount}：之後{spender}隨時可以轉走這些代幣，直到額度用完或被撤銷。',
	ApprovesCollection:
		'讓{operator}可以轉走發送方在合約{contract}持有的每一個代幣，包括現在和之後持有的，直到被撤銷。',
	MakesOwner:
		'讓{owner}成為合約{contract}的擁有者：擁有者在這個合約裡能做什麼（升級它、設定參數、轉走它持有的資產），由它的程式碼決定。',
	PointsAtNewCode: '讓合約{contract}指向新的程式碼{code}：從此由那段程式碼決定{contract}會做什麼。',
	MakesAdmin: '讓{admin}成為合約{contract}的管理者，管理者可以升級它。',
	CreditDelegation:
		'讓{delegatee}以發送方的信用借入這個債務代幣對應的資產，最多{amount}（Aave V3 信用委託：在{contract}上呼叫 approveDelegation，依 Aave 的 DebtTokenBase 定義）：債務算在發送方名下，借到的資產歸被委託方。',
	SubmitsDelegateSignature:
		'提交{owner}的簽名，讓{who}在{contract}上代表該帳戶操作（{function}）：{scope}',
	GrantsDelegate: '讓{who}在{contract}上代表發送方操作（{function}）：{scope}',
	GrantsRole: '在{contract}上授予{who}角色{role}：這個角色能做什麼，由它的程式碼決定。',
	SendsRawUnits: '把合約{contract}的代幣{n}個原始單位轉給{recipient}。',
	SetsAllowanceByPermit:
		'用{owner}簽署的 Permit 簽名（{usable}），把{spender}可動用{senders|true:發送方的|false:{owner}（不是發送方）的}代幣（合約{contract}）的授權額度設為{amount}：之後{spender}隨時可以轉走這些代幣，直到額度用完或被撤銷。',
	SetsAllowanceByDaiPermit:
		'用{owner}簽署的 Permit 簽名（{usable}；DAI 的 allowed 型 Permit，無上限），把{spender}可動用{senders|true:發送方的|false:{owner}（不是發送方）的}代幣（合約{contract}）的授權額度設為{amount}：之後{spender}隨時可以轉走這些代幣，直到額度用完或被撤銷。',
	UsableAnyTimeDai: '隨時可用：DAI 的到期時間 0 代表永不到期',
	UsableUntil: '可用到{time}',
	SelfPermit:
		'讓{contract}把發送方簽好的 Permit 簽名（selfPermit）提交給代幣合約{token}：{contract}可動用發送方這種代幣的授權額度變為{amount}，直到用完或被撤銷。',
	SelfPermitIfNecessary:
		'讓{contract}把發送方簽好的 Permit 簽名（selfPermit）提交給代幣合約{token}：{contract}可動用發送方這種代幣的授權額度變為{amount}，直到用完或被撤銷（IfNecessary：只有在授權額度低於這個數量時才會提交；否則什麼都不提交，授權額度維持不變）。',
	Permit2Approves:
		'讓{spender}透過{permit2}轉走發送方的代幣（合約{token}），最多{amount}{until|TimeNeverLargest:；有效期限：{until}|other:，有效到{until}}。只有發送方已在該代幣上授權給 Permit2，Permit2 才能轉走它。',
	Permit2SubmitsPermit:
		'把{owner}簽署的 Permit 簽名（{deadline|TimeNeverLargest:有效期限：{deadline}|other:可用到{deadline}}）提交給{permit2}：之後{spender}可以動用{senders|true:發送方的|false:{owner}（不是發送方）的}代幣，額度如下：{allowances}。只有代幣持有者已在某個代幣上授權給 Permit2，Permit2 才能轉走這個代幣。',
	UpToAtUntil:
		'代幣合約{token}最多{amount}{until|TimeNeverLargest:；有效期限：{until}|other:，有效到{until}}',
	Permit2MovesUnderAllowances: '讓{permit2}轉移{moves}，依據的是 Permit2 為呼叫者記錄的授權額度。',
	Permit2MovesBySignature: '讓{permit2}轉移{moves}，依據的是代幣持有者簽署的簽名。',
	MovesFromSender: '代幣合約{token}的{amount}，從發送方轉給{to}',
	MovesFrom: '代幣合約{token}的{amount}，從{from}轉給{to}',
	MovesAt: '在合約{contract}上把{what}從{from}轉給{to}。',
	AmountOfTokenId: '代幣 ID {id}的{n}個',
	TokenId: '代幣 ID {id}',
	RawUnitsOrTokenId: '{id}個原始單位（或代幣 ID {id}）',
	BySelector:
		'{what}這個函式是依 4 位元組選擇器認定為{signature}；其他函式也可能使用同一個選擇器，它實際做什麼，由合約的程式碼決定。',
	InCallsBySelector:
		'在{path}中：{what}這個函式是依 4 位元組選擇器認定為{signature}；其他函式也可能使用同一個選擇器，它實際做什麼，由合約的程式碼決定。',
	InnerCall: '第{n}個內部呼叫（{signature}）',
	// --- 請求的形式 ---
	AddressIfIncluded: '{address}（若交易上鏈）',
	CreateAddressNoSender: '不明：請求沒有寫明發送方',
	CreateAddressNoNonce: '不明：它取決於 Nonce，而請求把 Nonce 交給錢包決定',
	PlainTransferByShape:
		'沒有 calldata，所以沒有指定任何函式。如果接收方是合約，它的 receive 或 fallback 程式碼仍會執行；這一點沒有查核。',
	CallsFunctionOn:
		'呼叫{to}上的函式{selector}。下方的合約查核會盡可能辨識這個函式並解出參數；若有描述檔，ERC-7730 區塊會顯示描述檔如何說明這些參數。',
	CallsFunctionOnRecipient:
		'呼叫接收方的函式{selector}。下方的合約查核會盡可能辨識這個函式並解出參數；若有描述檔，ERC-7730 區塊會顯示描述檔如何說明這些參數。',
	CallWithoutSelector:
		'calldata 不到 4 個位元組，所以沒有指定任何函式；接收方的 fallback 程式碼會收到它。',
	DeploymentInitCode:
		'沒有接收方，所以 calldata 會作為新合約的初始化程式碼。那個合約會做什麼，沒有檢查。',
	// --- 摘要 ---
	NotReducedToItems: '它沒有歸入摘要的項目：下方的完整報告寫出了關於它已知的內容。',
	ItemsFromRequestData: '模擬沒有顯示它，所以這裡的項目是請求資料中寫明的，不是執行後看到的。',
	BackNotSplitPerItem:
		'這張訂單一起付出{given}項，換取付給掛單方的一項：換回的東西沒有分配到每一項，所以列在上方的訂單中，而不是列在這裡的每一項旁邊。',
	// --- 簽名 ---
	TokenHonoursPermitUnchecked:
		'驗證地址上的合約是否依規格實作了 EIP-2612，沒有查核；由它的程式碼決定。',
	// --- 執行中動用的授權額度 ---
	OnlyLosesAssets:
		'在觀察到的狀態中，{account}只有資產流出（Gas 除外）。付款或贈送是這個樣子；把資產轉到簽署者原本沒打算轉去的地方的請求，看起來也一樣：請確認資產流向哪裡。',
	AllowanceLeftNotDetermined:
		'在這次執行中，{owner}授權{spender}動用{token}，隨後{spender}轉走了這些代幣：剩下多少額度無法確定，因為呼叫結束後，這個代幣的 allowance() 沒有回應。',
	// --- 合約查核 ---
	SelectorNotInAbi:
		'選擇器{selector}不在上方的 ABI 中。這個呼叫可能會執行這項查核沒有辨識出的程式碼（自訂的代理合約，或 fallback 函式）。',
	NotAContract:
		'在讀取的區塊上，RPC 回傳這個地址沒有程式碼：目前呼叫它不會執行任何函式，calldata 只是資料；之後仍可能有人在這個地址部署程式碼。沒有再查詢其他資訊。',
	// --- 模擬未涵蓋的部分 ---
	SafeExecViaExecTransaction:
		'以簽署者呼叫 Safe 的 execTransaction 的方式執行，所以和鏈上一樣，由 Safe 自己的程式碼發出呼叫（msg.sender 是 Safe；DELEGATECALL 會在 Safe 自己的環境中執行目標的程式碼）。簽署者在這裡代替實際執行交易的人：tx.origin 和 execTransaction 的呼叫者都是簽署者；若有限制執行者的 guard，換成另一個執行者時可能有不同的結果。這次執行沒有附帶 ETH：若執行者附帶了 ETH，會增加 Safe 在這次呼叫中可用的資產。',
	ApprovalsAsApprovedHashes:
		'擁有者的確認在這裡以 Safe 的 approved-hash 簽名（v = 1）提供；實際的交易帶的是他們自己的簽名。Safe 的檢查對兩者一視同仁；會檢查簽名位元組的 guard，在這裡看到的位元組會不同。',
	SafeExecDirect:
		'以 Safe 直接呼叫目標的方式執行：msg.sender 是 Safe，和鏈上一樣；這裡的 tx.origin 是 Safe，而不是實際執行交易的人。沒有執行的部分：擁有者的簽名和門檻、Nonce 檢查、guard 在呼叫前後的檢查，以及任何 Gas 退款（gasPrice）。Safe 自己的程式碼也沒有執行；呼叫依 Safe 1.3.0 和 1.4.1 的方式發出（依據它們公開的原始碼）。',
	NewContractNotExamined:
		'它的程式碼只顯示大小：它會做什麼，以及是否與任何公開的原始碼相符，這裡都沒有查核。',
	UserOpExecutionContext:
		'帳戶由 EntryPoint 呼叫（msg.sender 與真實操作相同），但這裡的 tx.origin 是 EntryPoint 而不是 Bundler，也沒有套用 callGasLimit。',
	RunThroughEntryPoint:
		'依 Bundler 的方式送出：由一個替代的 Bundler（同時也是受益者）用 handleOps 只送出這一個操作，所以 EntryPoint 的驗證（簽名、Nonce、預付款、代付服務）、執行和 postOp 都和鏈上一樣執行。這裡的 Gas 價格不含基本費用，所以支付的手續費會不同；同一批送出的其他操作沒有執行。',
	RefusedThenRunDirectly:
		'EntryPoint 拒絕了這個操作（見「驗證」）：照原樣送出，它不會執行，除非這裡失敗的部分是只有 Bundler 才會提供的內容。這裡顯示的是直接執行帳戶的呼叫，沒有 validateUserOp、預付款或代付服務：是這個呼叫若被執行會做什麼，不是送出這個操作會發生什麼。',
	FailingOperationStillIncluded:
		'帳戶的呼叫回滾時，EntryPoint 仍會讓這個操作上鏈，帳戶（或它的代付服務）仍要支付手續費；只有呼叫造成的變化會被還原。',
	// --- 以交易雜湊或連結輸入的交易 ---
	RpcYours: '自訂 RPC（{host}）',
	RpcRelay: 'Elume 的中繼服務',
	RpcPublic: '公開 RPC {host}',
	NetworkById: '鏈{id}',
	LinkTestnet: '{host}是{network}，這是 Elume 不支援的測試網。Elume 不會到其他網路上查詢這筆交易。',
	LinkUserOperation:
		'{host}連結的是一個 ERC-4337 使用者操作：它的雜湊不是交易雜湊，而 Elume 目前還不查詢使用者操作。若要說明包含它的那筆交易，請貼上那筆交易的雜湊。',
	LinkSafeTransaction:
		'{host}連結的是一筆 Safe 交易：它的雜湊是 Safe 自己的，不是鏈上的交易，而 Elume 目前還不查詢這類雜湊。請貼上簽署它的請求，或執行它的那筆交易的雜湊。',
	LinkNetworkNotRun: '{host}指的是鏈{chain}，Elume 不支援這個網路。',
	LinkNotATransaction:
		'{host}是 Elume 認得的區塊鏈瀏覽器，但這個頁面不是交易頁面：請貼上某一筆交易的連結（…/tx/0x…），或它的雜湊。',
	LinkHostUnknown: '連結所在的網站{host}不是 Elume 認得的網站：不會依它判斷網路。',
	LinkNamesNoNetwork: '連結（{host}）沒有指明網路。',
	LinkUnknownNetwork: '連結（{host}）指明的網路是{name}，Elume 不認得這個名稱：不會依它判斷網路。',
	TxProbing:
		'正在透過 Elume 的中繼服務，在它支援的{n}個網路上查詢交易{hash}（目前已有{answered}個網路回覆）……',
	TxFetching: '正在{network}上查詢交易{hash}……',
	TxNotFound:
		'{rpc}回覆：{network}上沒有雜湊為{hash}的交易。它可能在其他網路上、這個節點還沒收到、已被丟棄或被取代（這只是某個節點交易池當下的狀態，沒有節點會把它當成事實保留），也可能根本不是交易雜湊，而是使用者操作、Safe 交易、訊息或區塊的雜湊。',
	TxNotFoundMaybeUserOperation:
		'{host}的交易頁面也會依雜湊顯示 ERC-4337 使用者操作：這可能就是一個使用者操作，而 Elume 目前還不查詢使用者操作。',
	TxIsBlockHash: '這是{network}上區塊{block}的雜湊，不是交易雜湊。',
	TxNotOnRelay:
		'Elume 的中繼服務在它支援的{n}個網路（{networks}）上都沒有找到這個雜湊的交易。請選擇要查詢的網路：會透過該網路的 RPC 查詢。',
	TxRelayIncomplete:
		'Elume 的中繼服務支援的{n}個網路中，有{answered}個回覆了，都沒有這個雜湊的交易；{unanswered}沒有回覆。請選擇要查詢的網路。',
	TxOnSeveral:
		'有{n}個網路上都有這個雜湊的交易：{networks}。同一個雜湊確實可能出現在多個網路上（沒有鏈 ID 的交易被重放、無私鑰部署）：請選擇要說明哪一筆。',
	TxLookupFailed: '無法在{network}上讀取交易{hash}：{why}',
	TxNotRequestDeposit:
		'這是鏈從 L1 存入的交易（類型{kind}）：在這條鏈上沒有人簽署它，所以沒有請求可以說明。只顯示它的交易收據。',
	TxNotRequestSystem:
		'這是鏈自己產生的交易（類型{kind}）：沒有人簽署它，所以沒有請求可以說明。只顯示它的交易收據。',
	TxNotRequestTempo:
		'這是一筆 Tempo 交易（類型 0x76：一批呼叫，有自己的手續費規則），Elume 目前還無法重建它：只顯示它的交易收據。',
	TxNotRequestUnknown: '這是一筆類型為{kind}的交易，Elume 無法重建這種類型：只顯示它的交易收據。',
	TxNotRebuilt: '{rpc}回傳的這筆交易無法重建成請求：{why}',
	MinedSucceeded: '成功：在區塊{block}中，是{count}筆交易中的第{position}筆，時間{time}。',
	MinedFailed:
		'失敗（已回滾）：在區塊{block}中，是{count}筆交易中的第{position}筆，時間{time}。回滾的交易除了發送方的 Nonce 和餘額（手續費）之外，什麼都不會改變。',
	MinedReceiptUnread:
		'在區塊{block}中，是{count}筆交易中的第{position}筆，時間{time}；無法讀取它的交易收據，所以不知道它是否成功：{why}',
	MinedPending:
		'依{rpc}的回覆，它還不在任何區塊中（該節點的最新區塊是{head}）。這裡把它當作現在送出來說明。',
	MinedFee: '已付手續費：{fee}（{gas} Gas，每單位 Gas {price}）。',
	MinedFeeL1: '已付手續費：{fee}（{gas} Gas，每單位 Gas {price}，另加 L1 資料費{l1}）。',
	MinedConfirmations: '它之後已有{n}個區塊（截至區塊{head}）。',
	MinedFrom: '依{rpc}的回覆：交易本身和它的交易收據。',
	MinedSenderIsCoinbase: '依區塊標頭，發送方{sender}也是這個區塊的手續費接收方（coinbase）。',
	MinedPre155:
		'簽署時沒有寫入鏈 ID（EIP-155 之前）：在任何接受它的網路上都有效；這裡是找到它的那個網路。',
	MinedRebuilt:
		'下方的請求是依{rpc}回傳的交易{hash}重建的：包括它的發送方、接收方、金額、資料、Gas 上限和 Nonce，以及它所帶的存取清單、blob 雜湊和授權。',
	MinedArbitrumGas:
		'重建出的 Gas 上限，是這筆交易的{limit}減去交易收據顯示用於 L1 資料的{l1} Gas：也就是執行實際可用的部分。',
	MinedBundle:
		'這筆交易包含{n}個使用者操作（ERC-4337 handleOps）：下方說明的是 Bundler 的呼叫。若要說明其中一個操作，需要它自己的請求；目前還不支援依雜湊查詢使用者操作。',
	MinedFeeNotIncluded: '重新執行的餘額不含手續費：已付的手續費以交易收據為準。',
	MinedFeeNotIncludedBlob:
		'重新執行的餘額不含 Gas 費（已付的手續費以交易收據為準），但包含執行時收取的 blob 費用。',
	MinedLaterNotChecked: '它留下的狀態來自上鏈前一刻的重新執行；現在是否仍然有效，這裡沒有查核。',
	MomentBeforeApplied:
		'在這筆交易之前重新執行：區塊{parent}之後的狀態，加上區塊{block}中排在它前面的{n}筆交易，取自{rpc}對該區塊的追蹤資料。',
	MomentBeforeFirst:
		'在這筆交易之前重新執行，它是區塊{block}的第一筆交易：區塊{parent}之後的狀態，前面沒有需要套用的交易。',
	MomentBeforeNotApplied:
		'在區塊{block}開始時重新執行，而不是緊接在這筆交易之前：該區塊中排在它前面的{n}筆交易造成的變化沒有套用（{why}）。',
	MomentBeforeUnread: '無法讀取這筆交易之前的狀態：{why}',
	MomentNow: '在最新狀態（區塊{block}）上重新執行，就像現在再送出同樣的呼叫。',
	NowPreface:
		'這筆交易已經上鏈（區塊{block}；鏈上結果：{status}）。它的 Nonce {nonce}已被使用，所以無法照原樣再次送出；這次執行忽略 Nonce，只執行它的呼叫。成功過一次的呼叫，重複時可能失敗：訂單已成交、簽名或 Nonce 已用過、截止時間或區塊時間已過。',
	NowPrefaceNext:
		'這筆交易已經上鏈（區塊{block}；鏈上結果：{status}）。它的 Nonce {nonce}已被使用（發送方的下一個 Nonce 是{next}），所以無法照原樣再次送出；這次執行忽略 Nonce，只執行它的呼叫。成功過一次的呼叫，重複時可能失敗：訂單已成交、簽名或 Nonce 已用過、截止時間或區塊時間已過。',
	NowAuthorizations:
		'它的{n}項授權所簽的 Nonce 現在都已被使用：協定會略過這樣的授權，所以這次執行不會像原交易那樣套用它們。',
	MinedOriginal: '原交易在鏈上{status}（交易收據）。',
	RerunAgrees: '重新執行{status}，與這筆交易在鏈上的結果相同（交易收據）。',
	RerunNotReproduced:
		'鏈上的結果是{chain}；這裡重新執行的結果是{run}：重新執行沒有重現這筆交易，所以它轉移的資產不會當作實際發生的情況顯示。',
	RerunGasSame: 'Gas {gas}，與交易收據相同。',
	RerunGasDiffers:
		'Gas 不同：這裡是{run}，鏈上是{chain}。這裡的狀態或規則與鏈上並不完全相同，所以重新執行的結果並不精確。',
	RerunGasNotCompared: '沒有與交易收據比對 Gas：{why}。',
	NetworkByIdListed: '鏈{id}',
	ListNoEntriesForChain: '已載入，但沒有鏈{chain}的條目：在這條鏈上它什麼也沒核對',
	DelegateScopeVenus:
		'在 Venus 中，獲准的代理人可以代該帳戶借款，債務記在該帳戶名下，借出的資金付給代理人（borrowBehalf）；也可以贖回該帳戶存入的資產，贖回所得付給代理人（redeemBehalf、redeemUnderlyingBehalf）：它能拿走抵押品，把債務留給該帳戶（Venus 的市場合約程式碼會檢查 comptroller.approvedDelegates）。',
	GapRpcFailed: '{method}：{why}'
} satisfies Templates;
