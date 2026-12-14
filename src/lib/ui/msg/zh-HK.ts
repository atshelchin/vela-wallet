/**
 * 每個訊息 id 的繁體中文（香港）範本（core round 24）：書面語、用 zh-HK 詞彙表的說法；意思與核心的英文範本
 * 完全一致——讀到什麼、未有核對什麼、是誰的說法、什麼未能確定——不加強亦不減弱，並使用相同的 `{name}` 槽位
 * （`msg.spec.ts` 比對）。槽位旁不手動加空格，由排版處理；第三方的原文由渲染器加上引號，範本不另加。
 */
import type { Templates } from './types.ts';
import { ZH_HK_CONTRACTS } from './cat/contracts.zh-HK.ts';
import { ZH_HK_SIMULATION } from './cat/simulation.zh-HK.ts';
import { ZH_HK_REPORT } from './cat/report.zh-HK.ts';
import { ZH_HK_BASIS } from './cat/basis.zh-HK.ts';
import { ZH_HK_TITLES } from './cat/titles.zh-HK.ts';
import { ZH_HK_ROWS } from './cat/rows.zh-HK.ts';
import { ZH_HK_SIGNATURE } from './cat/signature.zh-HK.ts';
import { ZH_HK_FIELDS } from './cat/fields.zh-HK.ts';

export const ZH_HK = {
	...ZH_HK_CONTRACTS,
	...ZH_HK_SIMULATION,
	...ZH_HK_REPORT,
	...ZH_HK_SIGNATURE,
	...ZH_HK_ROWS,
	...ZH_HK_BASIS,
	...ZH_HK_TITLES,
	...ZH_HK_FIELDS,
	// --- 請求 ---
	MethodNotStated: '未有寫明：請求沒有 JSON-RPC 外層',
	EnvelopeReadAsBatch:
		'沒有：因為它有{fields}，所以當作 wallet_sendCalls 的參數（一批調用，EIP-5792）讀取',
	UnknownObjectFields:
		'這個物件沒有 "method"，亦不是交易（{{"to", "data", "value", …}}）、一批調用（wallet_sendCalls：{{"calls", …}}）、EIP-712 結構化訊息（{{"types", "primaryType", "domain", "message"}}）、ERC-4337 用戶操作（{{"sender", "nonce", "callData", …}}），也不是 Safe 匯出的 Safe 交易。它的欄位：{fields}。',
	ChosenChainDiffers:
		'請求寫明的是鏈{request}，你選擇的是鏈{chosen}。這裡按鏈{request}讀取和模擬，因為錢包會在這條鏈上發送。',
	// --- 一批調用（EIP-5792） ---
	BatchNoCalls: '這批調用是空的：「calls」沒有任何調用。',
	BatchCallsNotList: '「calls」必須是一個調用列表。',
	BatchCallNotObject: '第{call}個調用不是含有「to」、「data」或「value」的物件。',
	BatchCallEmpty:
		'第{call}個調用既沒有接收方（「to」），也沒有數據（「data」）：沒有可發送的內容。',
	BatchAtomicNotBool: '「atomicRequired」只可以是 true 或 false。',
	BatchChainsDiffer: '這些調用寫明的鏈不同（{first}和{second}）；一項請求只會在一條鏈上發送。',
	BatchUnknownField:
		'它有「calls」，像一批調用（wallet_sendCalls），但還有「{field}」，而一批調用不會有這個欄位。',
	BatchPreparedCalls:
		'它有「calls」和「key」：這是 ERC-7836 的 wallet_prepareCalls，用來準備稍後才簽署的調用；Elume 暫時未能讀取這類請求。',
	BatchAtomic: '錢包須一次過執行這{n}個調用：只會全部生效或全部不生效，中間不會插入其他交易。',
	BatchNotAtomic: '錢包可以逐一送出這{n}個調用：如其中一個失敗，排在它之前的調用可能已經生效。',
	BatchAtomicityNotStated: '請求沒有說明這些調用是否必須一次過執行。',
	BatchExecutionUndetermined:
		'錢包如何執行這批調用（透過帳戶本身的程式碼合成一筆交易，還是分成多筆交易），由錢包和帳戶決定，並非由這項請求決定。',
	BatchVersionUnknown: '{version}：不是 Elume 認識的版本（1.0、2.0.0）；其欄位按 2.0.0 讀取',
	CapabilityPaymaster:
		'網絡費用可能由他人代付：請求要求錢包使用{host}的代付服務（ERC-7677）。由誰支付、條件如何，由錢包與該服務決定；這部分未有模擬。',
	CapabilityPaymasterNoHost:
		'網絡費用可能由他人代付：請求要求錢包使用一項代付服務（ERC-7677）。由誰支付、條件如何，由錢包與該服務決定；這部分未有模擬。',
	CapabilityOptional: '請求要求使用錢包功能{name}，並標明為可選：不具備這項功能的錢包可以忽略它。',
	CapabilityRequired:
		'請求要求錢包必須具備功能{name}：不支援這項功能的錢包須拒絕整項請求（EIP-5792）。這項功能做什麼，這裡未納入模擬。',
	BatchRunInOrder: '這些調用按順序模擬；每個調用都會看到之前的調用所作的改變。',
	BatchRunAccountNoCode:
		'當作帳戶依次發送{n}筆交易來模擬；每個調用的發送方（msg.sender）都是這個帳戶。如要一次過執行，錢包須先升級這個帳戶（EIP-7702）；這次升級不在這項請求之內，亦未有模擬。',
	BatchRunAccountDelegated:
		'這個帳戶已委託給{delegate}，執行其程式碼。模擬時，各個調用直接以帳戶身份發送；錢包原本會經由那段程式碼執行這些調用，但模擬時並未執行那段程式碼，而那段程式碼可以加入這裡沒有顯示的檢查或效果。',
	BatchRunAccountContract:
		'這個帳戶是合約（智能帳戶）。模擬時，當作由它自己逐一發送每個調用；實際上由它本身的程式碼執行，而這段程式碼可以加入這裡沒有顯示的檢查、費用或效果。',
	BatchRunAccountNotRead:
		'模擬時，每個調用都按順序以帳戶本身的身份發送（msg.sender 和 tx.origin 都是這個帳戶）。這個帳戶是普通帳戶、已委託的帳戶還是合約，未有讀取：智能帳戶或使用 EIP-7702 的錢包，會透過程式碼執行一批調用，而這些程式碼可以加入這裡沒有顯示的檢查或效果。',
	BatchCapabilitiesNotRun: '請求要求的錢包功能（{names}）未有執行。',
	RunStoppedInBuiltin:
		'執行停在{address}內：這個地址的程式碼在這個網絡上代表一項內置功能，而 Elume 不會執行內置功能。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunStoppedInNamedBuiltin:
		'執行停在{address}內：這個地址在這個網絡上是{builtin}，一項 Elume 不會執行的內置功能。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunStoppedAtReservedAddress:
		'執行調用了{address}：這個地址沒有程式碼，也不是以太坊的預編譯合約；在這個網絡上它可能是一項內置功能，而 Elume 不會執行內置功能。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunUsedAbsentOpcode:
		'執行時用了{opcode}，但這個網絡沒有這個操作碼；Elume 按以太坊的方式執行了它。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunReadUnknownValue:
		'執行時讀取了{opcode}，而 Elume 不知道它在這個網絡上的值。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunOutcomeInconclusive: '未能確定：既不是成功，也不是失敗',
	RunOutcomeNotRun: '未有執行：之前的調用沒有成功',
	RunOutcomeSucceeds: '成功',
	RunUsedOpcodeNotModelled:
		'執行時用了帶金額的{opcode}，這個網絡會以自己的方式檢查和記錄；Elume 沒有把這一點納入模擬。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunReadL1BlockHash:
		'執行時讀取了 BLOCKHASH：在這個網絡上，它傳回的是 ArbOS 所保存的以太坊區塊哈希；Elume 沒有把這一點納入模擬。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunUsedMissingNativeCoin:
		'執行時轉移或讀取了原生代幣，但這個網絡沒有原生代幣：它會拒絕任何帶金額的轉帳，並把所有餘額讀作 0。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunPrecompileInputTooLarge:
		'執行時向預編譯合約{address}傳入了{length}字節的輸入，超過這個網絡在該處接受的上限（{max}字節）：在鏈上可能會失敗，而 Elume 的執行不會失敗。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunValueRefused:
		'執行時向{address}轉入或從它轉出原生 USDC，而這個網絡會拒絕這類轉帳（零地址，或其封鎖名單上的帳戶）。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunBelowReserve:
		'執行時{address}用掉 MON 之後，餘額少於 10 MON，而 Monad 的預留餘額規則可能令它回滾。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	RunGasAboveUnconfirmedCap:
		'請求提供{gas} Gas，超過 Elume 假定這個網絡單筆交易所允許的上限{cap}；這個上限未有對照該網絡的資料確認：網絡會否拒絕，不得而知。結果既不能顯示為成功，也不能顯示為失敗，所以這裡不顯示任何效果。',
	NetworkRules:
		'{network}本身在這個區塊適用的規則（按 Elume 的規則表）：{fork}，建基於以太坊的{spec}規則。這裡未納入模擬：{gaps}。',
	NetworkRulesComplete:
		'{network}本身在這個區塊適用的規則（按 Elume 的規則表）：{fork}，建基於以太坊的{spec}規則。規則表列出的差異，這裡沒有遺漏任何一項。',
	NetworkRulesReplayed:
		'{network}本身在這個區塊適用的規則（按 Elume 的規則表）：{fork}，建基於以太坊的{spec}規則。從該網絡抽樣的{n}筆交易，按其本身的追蹤數據重放（2026 年 11 月），每一筆的執行狀態、執行 Gas、日誌和狀態變化都與鏈上相同（費用除外）。這裡未納入模擬：{gaps}。',
	NetworkRulesBuiltinsReplayed:
		'{network}本身在這個區塊適用的規則（按 Elume 的規則表）：{fork}，建基於以太坊的{spec}規則，並由 Elume 執行該網絡的原生代幣內置功能。該網絡的{n}筆交易（整個區塊抽樣，2026 年 11 月）按鏈上收據重放，每一筆的執行狀態、Gas 用量和日誌都與鏈上相同，而每個帳戶在所屬區塊結束時的原生代幣餘額亦相符（費用除外）。這裡未納入模擬：{gaps}。',
	NetworkRulesBuiltinsUnreplayed:
		'{network}本身在這個區塊適用的規則（按 Elume 的規則表）：{fork}，建基於以太坊的{spec}規則，並由 Elume 執行該網絡的原生代幣內置功能；執行這些功能的程式碼只對照過測試網的收據重放，未有對照這個網絡本身。這裡未納入模擬：{gaps}。',
	NetworkRulesUnknown:
		'以太坊目前的規則（{fork}，建基於{spec}）：Elume 不知道鏈{chain}的規則，所以在兩者不同之處（Gas 成本、費用、內置功能、區塊數值的讀取結果），所顯示的結果未必是該網絡上會發生的情況。',
	NetworkRulesUnknownAtBlock:
		'以太坊目前的規則（{fork}，建基於{spec}）：Elume 的規則表只有{network}從較後區塊起的規則，所以在兩者不同之處，所顯示的結果未必是該網絡當時發生的情況。',
	RulesUnconfirmed:
		'以下各項未有對照{network}本身的資料確認，所以模擬在這些方面可能與鏈上不同：{items}。',
	// --- 其他句子嵌入的片段 ---
	InCode: '{ident}',
	// --- ERC-7730 呈現 ---
	DescriptorInRegistry: '官方註冊表中的{path}',
	DescriptorInRegistryViaImplementation:
		'官方註冊表中的{path}，綁定的是代理合約的實現合約（見合約檢查）',
	DescriptorNoneFoundNoReason: '找不到',
	DescriptorNoneForAddress: '找不到：註冊表沒有鏈{chain}上地址{address}的描述檔案',
	DescriptorNoneUnsupportedDomain:
		'未有查詢：只有簽名域含 chainId 和 verifyingContract 的 EIP-712 訊息，才會查詢描述檔案',
	RenderedWithErc20Template:
		'註冊表沒有這個合約的描述檔案，但函數選擇器屬於 ERC-20，所以參數按 ERC-20 調用顯示。選擇器只有 4 個字節：這個合約的行為是否與標準代幣一樣，未有確認。',
	TemplateSaysWithFields:
		'「{intent}」，欄位見下方：這是按選擇器所指的 ERC-20 函數解碼的參數。調用實際做什麼，由合約的程式碼決定。',
	TemplateSays:
		'「{intent}」：這是按選擇器所指的 ERC-20 函數解碼的參數。調用實際做什麼，由合約的程式碼決定。',
	DescriptorSaysWithFieldsAttested:
		'{intent}，欄位見下方。這是描述檔案作者的說法，套用在請求的參數上；它並非從合約的程式碼得出，不過你信任的一個審計方已為這份描述檔案出具證明。',
	DescriptorSaysAttested:
		'{intent}。這是描述檔案作者的說法，套用在請求的參數上；它並非從合約的程式碼得出，不過你信任的一個審計方已為這份描述檔案出具證明。',
	DescriptorSaysWithFields:
		'{intent}，欄位見下方。這是描述檔案作者的說法，套用在請求的參數上；它並非從合約的程式碼得出，亦沒有你信任的審計方為它出具證明。',
	DescriptorSays:
		'{intent}。這是描述檔案作者的說法，套用在請求的參數上；它並非從合約的程式碼得出，亦沒有你信任的審計方為它出具證明。',
	NamesShownForAddresses:
		'代幣名稱和符號來自代幣合約本身，ENS 名稱來自反向紀錄並經正向核對：合約可以為自己取任何名稱。每個名稱旁邊都顯示了地址。',
	DescriptorAttested:
		'{auditor}已為這份描述檔案出具證明（UID {uid}）：從簽名恢復出的正是該審計方，證明涵蓋這裡所顯示描述檔案的哈希，而且未有在 EAS 上撤銷',
	NoTrustedAuditors:
		'你的設定中未有任何審計方，因此未有核對是否有人為這份描述檔案出具證明。請把這裡顯示的內容當作預覽：加入審計方的地址，便會核對其證明。',
	DescriptorKeyDiffers:
		'其格式鍵是{key}，而已驗證 ABI 中的函數是{abi}：選擇器相同但類型不同，所以描述檔案把這些字節顯示成並非其實際內容的東西。',
	RenderingMisreads: '{path}：描述檔案引擎讀出的是{shown}，嚴格解碼讀出的是{strict}。',
	UnshownArgumentsInMessage: '訊息中有{n}個參數（{paths}），描述檔案既沒有顯示，也沒有標為隱藏。',
	UnshownArgumentsInCall:
		'調用中有{n}個參數（{paths}），描述檔案既沒有顯示，也沒有標為隱藏；合約檢查中已解碼的參數會逐一顯示。',
	CoverageButTrailing:
		'{whole}的每個參數都已由描述檔案顯示或標為隱藏；參數之後的{bytes}個字節，沒有任何顯示方式會列出',
	TrailingBytesNoRendering:
		'調用數據在顯示方式所讀取的所有參數之後，還有{bytes}個字節：這個地址上的程式碼可以讀取這些字節，而這裡沒有任何地方顯示其內容。',
	CoverageComplete: '{whole}的每個參數都已由描述檔案顯示或標為隱藏',
	HiddenOnPurpose: '{paths}：描述檔案作者把這些參數標為永不顯示，認為不值得顯示。',
	// --- 卡片：程式碼、源代碼、名稱、資料 ---
	CardHasCode: '{address}：有程式碼',
	CardNoCode: '{address}：沒有程式碼',
	HasCode: '有程式碼',
	NoCode: '沒有程式碼',
	SourcesReproduced: '源代碼已由 Elume 重現',
	ChannelServesSources: '{channel}提供已驗證的源代碼',
	NoVerifiedSources: '找不到已驗證的源代碼',
	SourcesNotCheckedNoCode: '未有檢查源代碼：這個地址沒有程式碼',
	SourcesNotCheckedUnreadable: '未有檢查源代碼：未能讀取程式碼',
	SourcesNotCheckedDelegated:
		'未有檢查源代碼：這是委託給{delegate}的帳戶（其程式碼是委託標記 0xef0100…）；獲委託合約的源代碼見其本身的卡片',
	Name: '{name}',
	ProfileNotAskedNoExplorer: '未有查詢：Elume 不知道這條鏈有哪個區塊鏈瀏覽器可以查詢',
	ProfileAskedNoAnswerYet: '已查詢（{url}），尚未回應',
	ProfileAnswered: '已回應（{url}）',
	ProfileAskedNoUsableAnswer: '已查詢（{url}），沒有可用的回應',
	ProfileAskedHttp: '已查詢（{url}），沒有可用的回應：HTTP {status}',
	// --- 名單 ---
	OnBlockList: '這個地址列於{title}，這是{publisher}發布的封鎖名單（其條目：{entry}）',
	TokenListNamesTokenWithDecimals:
		'{publisher}的名單{title}把這個地址列為代幣{token}（{decimals}位小數）',
	TokenListNamesTokenWithDecimalsS:
		'{publisher}的名單{title}把這個地址列為代幣{token}（{decimals}位小數）',
	TokenListNamesToken: '{publisher}的名單{title}把這個地址列為代幣{token}',
	TokenListNamesTokenS: '{publisher}的名單{title}把這個地址列為代幣{token}',
	AllowListNames: '{publisher}的名單{title}把這個地址列為{entry}',
	AllowListNamesS: '{publisher}的名單{title}把這個地址列為{entry}',
	OnNoList: '已查詢的名單都沒有列出這個地址',
	ListNotLoaded: '未有核對：未能載入{title}（{why}）',
	ListNotFetchedYet: '尚未取得',
	ListNotFetchedForChain: '未有取得鏈{chain}的部分',
	ListTooManyEntries: '超過{n}個條目',
	ListFileHttp: '{file}：HTTP {status}',
	ListFileTooLarge: '{file}：超出大小上限',
	ListFileNotJson: '{file}：不是 JSON',
	ListFileFailed: '{file}：{reason}',
	// --- 摘要值 ---
	DigestOf: '{digest}（{covers}）',
	CoversCalldataTo: '調用數據（發往{to}），{bytes}字節',
	CoversCalldataCreation: '調用數據（建立合約），{bytes}字節',
	CoversCallTo: '第{n}個調用（發往{to}），{bytes}字節',
	CoversCallCreation: '第{n}個調用（建立合約），{bytes}字節',
	CoversTypedData: '結構化訊息',
	CoversMessage: '訊息，{bytes}字節',
	// --- 時間 ---
	TimeAt: '{time}（{unix}）',
	TimeLargestDate: '{time}（{unix}，即 uint{bits} 的最大值：這是一個日期，並非「永不」）',
	TimeNeverLargest: '永不（uint{bits} 的最大值）',
	TimeNeverInPractice: '{time}（{unix}）：實際上等於永不',
	TimeBeyond9999: '{n}，超過公元 9999 年：實際上等於永不',
	// --- 調用按選擇器授予的權限 ---
	RawUnitsUnlimitedInEffect: '{n}，實際上無上限（2^128 個原始單位或以上）',
	RawUnits: '{n}個原始單位',
	ExpiresEndOfBlock: '設定它的那個區塊結束時（expiration 為 0）',
	Permit2At: 'Permit2（{address}）',
	NotPermit2At: '{address}（有 Permit2 的函數，但不是 Permit2 的標準地址）',
	DelegateScopeComet:
		'在 Compound III（Comet；allow 位於其 CometExt 擴展合約）中，獲授權的地址可以提取和轉走帳戶的基礎資產和抵押品，並以該帳戶作抵押借入（Comet 的 hasPermission）。',
	DelegateScopeMorpho:
		'在 Morpho Blue 中，獲授權的地址可以代帳戶提取資產、借入及提取抵押品（Morpho 的 _isSenderAuthorized）。',
	DelegateScopeAave:
		'在 Aave V3 中，獲委託方可以憑委託方的信用借入，最多至已簽署的數額（信用委託）：債務屬於委託方。',
	DelegateScopeUnknown: '獲委託方在那裡可以做什麼（借入、贖回、轉移倉位），由其程式碼決定。',
	SetsAllowance:
		'把{spender}對發送方代幣{contract}的授權額度設為{amount}：此後{spender}可以隨時轉走這些代幣，直至額度用完或被撤銷。',
	RaisesAllowance:
		'把{spender}對發送方代幣{contract}的授權額度提高{amount}：此後{spender}可以隨時轉走這些代幣，直至額度用完或被撤銷。',
	ApprovesCollection:
		'讓{operator}可以轉走發送方在合約{contract}持有的每一個代幣，包括現在和日後持有的，直至授權被撤銷。',
	MakesOwner:
		'令{owner}成為合約{contract}的擁有人：擁有人在那裡可以做什麼（升級合約、設定參數、轉走合約持有的資產），由其程式碼決定。',
	PointsAtNewCode:
		'令合約{contract}指向新的程式碼{code}：此後由這段程式碼決定合約{contract}做什麼。',
	MakesAdmin: '令{admin}成為合約{contract}的管理員，管理員可以升級該合約。',
	CreditDelegation:
		'讓{delegatee}憑發送方的信用，借入這種債務代幣所對應的資產，最多{amount}（Aave V3 信用委託：在{contract}上調用 approveDelegation，按 Aave 的 DebtTokenBase 定義）：債務屬於發送方，借入的資產歸{delegatee}。',
	SubmitsDelegateSignature:
		'提交{owner}的簽名，讓{who}在合約{contract}代該帳戶行事（{function}）：{scope}',
	GrantsDelegate: '讓{who}在合約{contract}代發送方行事（{function}）：{scope}',
	GrantsRole: '在合約{contract}授予{who}角色{role}：這個角色可以做什麼，由其程式碼決定。',
	SendsRawUnits: '把代幣{contract}的{n}個原始單位發送給{recipient}。',
	SetsAllowanceByPermit:
		'憑{owner}簽署的 Permit 簽名（{usable}），把{spender}對{senders|true:發送方|false:{owner}（並非發送方）}所持代幣{contract}的授權額度設為{amount}：此後{spender}可以隨時轉走這些代幣，直至額度用完或被撤銷。',
	SetsAllowanceByDaiPermit:
		'憑{owner}簽署的 Permit 簽名（{usable}；DAI 的 allowed 式 Permit，額度無上限），把{spender}對{senders|true:發送方|false:{owner}（並非發送方）}所持代幣{contract}的授權額度設為{amount}：此後{spender}可以隨時轉走這些代幣，直至額度用完或被撤銷。',
	UsableAnyTimeDai: '隨時可用：DAI 的到期時間 0 表示永不到期',
	UsableUntil: '可用至{time}',
	SelfPermit:
		'讓合約{contract}把發送方已簽署的 Permit 簽名（selfPermit）提交給代幣{token}：合約{contract}對發送方這種代幣的授權額度變為{amount}，直至額度用完或被撤銷。',
	SelfPermitIfNecessary:
		'讓合約{contract}把發送方已簽署的 Permit 簽名（selfPermit）提交給代幣{token}：合約{contract}對發送方這種代幣的授權額度變為{amount}，直至額度用完或被撤銷（IfNecessary：只有在目前額度低於這個數額時才會提交；否則不提交任何內容，額度維持不變）。',
	Permit2Approves:
		'讓{spender}透過{permit2}最多動用發送方的{amount}（代幣{token}）{until|TimeNeverLargest:；有效期：{until}|other:，直至{until}}。只有發送方已就這種代幣授權 Permit2，Permit2 才能轉移它。',
	Permit2SubmitsPermit:
		'把{owner}簽署的 Permit 簽名（{deadline|TimeNeverLargest:有效期：{deadline}|other:可用至{deadline}}）提交給{permit2}：此後{spender}可以動用{senders|true:發送方|false:{owner}（並非發送方）}的代幣：{allowances}。只有代幣持有人已就該代幣授權 Permit2，Permit2 才能轉移它。',
	UpToAtUntil:
		'代幣{token}最多{amount}{until|TimeNeverLargest:；有效期：{until}|other:，直至{until}}',
	Permit2MovesUnderAllowances: '讓{permit2}轉移{moves}，依據的是 Permit2 為調用方記錄的授權額度。',
	Permit2MovesBySignature: '讓{permit2}轉移{moves}，依據的是代幣持有人簽署的簽名。',
	MovesFromSender: '{amount}（代幣{token}），由發送方轉給{to}',
	MovesFrom: '{amount}（代幣{token}），由{from}轉給{to}',
	MovesAt: '在合約{contract}把{what}由{from}轉給{to}。',
	AmountOfTokenId: '代幣 ID {id}，數量{n}',
	TokenId: '代幣 ID {id}',
	RawUnitsOrTokenId: '{id}個原始單位（或代幣 ID {id}）',
	BySelector:
		'{what}這個函數是按 4 字節選擇器認定為{signature}；其他函數亦可能共用這個選擇器，而函數實際做什麼由合約的程式碼決定。',
	InCallsBySelector:
		'在{path}中：{what}這個函數是按 4 字節選擇器認定為{signature}；其他函數亦可能共用這個選擇器，而函數實際做什麼由合約的程式碼決定。',
	InnerCall: '第{n}個內部調用（{signature}）',
	// --- 請求的形式 ---
	AddressIfIncluded: '{address}（如交易納入區塊）',
	CreateAddressNoSender: '不明：請求沒有寫明發送方',
	CreateAddressNoNonce: '不明：取決於 Nonce，而請求把 Nonce 留給錢包決定',
	PlainTransferByShape:
		'沒有調用數據，所以沒有指定任何函數。如接收方是合約，其 receive 或 fallback 程式碼仍會執行；這一點未有檢查。',
	CallsFunctionOn:
		'調用{to}的函數{selector}。下方的合約檢查會盡可能識別這個函數並解碼其參數；如有描述檔案，ERC-7730 部分會顯示描述檔案如何描述這些參數。',
	CallsFunctionOnRecipient:
		'調用接收方的函數{selector}。下方的合約檢查會盡可能識別這個函數並解碼其參數；如有描述檔案，ERC-7730 部分會顯示描述檔案如何描述這些參數。',
	CallWithoutSelector:
		'調用數據不足 4 個字節，所以沒有指定任何函數；接收方的 fallback 程式碼會收到這些數據。',
	DeploymentInitCode:
		'沒有接收方，所以調用數據會用作新合約的初始化程式碼。新合約會做什麼，未有檢查。',
	// --- 摘要 ---
	NotReducedToItems: '它未有歸入摘要的項目：下方的完整報告列出了有關它的已知內容。',
	ItemsFromRequestData:
		'模擬沒有顯示這一點，所以這裡的項目是請求數據所寫的內容，而非執行後所見的結果。',
	BackNotSplitPerItem:
		'這筆訂單一併付出{given}項，換取付給掛單方的一項：換回的東西沒有按付出的每一項分攤，所以列在上方的訂單中，而不是列在這裡的每一項旁邊。',
	// --- 簽名 ---
	TokenHonoursPermitUnchecked:
		'驗證地址上的合約是否按規範實現 EIP-2612，未有核對；由其程式碼決定。',
	// --- 模擬中動用的授權額度 ---
	OnlyLosesAssets:
		'在觀察到的狀態中，{account}只有資產流出（Gas 除外）。付款或贈送是這樣；一項把資產送到簽署人無意送往之處的請求，亦是這樣：請查看資產流向哪裡。',
	AllowanceLeftNotDetermined:
		'在這次模擬中，{owner}給予{spender}對{token}的授權額度，其後{spender}轉走了這些代幣：剩餘額度未能確定，因為調用之後該代幣的 allowance() 沒有回應。',
	// --- 合約檢查 ---
	SelectorNotInAbi:
		'選擇器{selector}不在上方的 ABI 中。這次調用可能會執行這項檢查未有識別的程式碼（自訂的代理合約，或 fallback 函數）。',
	NotAContract:
		'按 RPC 的傳回結果，在讀取的區塊，這個地址沒有程式碼：目前那裡不會執行任何函數，調用數據只是數據；日後仍可能有程式碼部署到這個地址。除此之外，沒有再查詢其他資料。',
	// --- 模擬未有納入的部分 ---
	SafeExecViaExecTransaction:
		'模擬時由簽署人調用 Safe 的 execTransaction，所以與鏈上一樣，由 Safe 本身的程式碼發出調用（msg.sender 是 Safe；DELEGATECALL 會在 Safe 本身的環境中執行目標合約的程式碼）。簽署人代替實際的執行者：這裡 tx.origin 和 execTransaction 的調用方都是簽署人；如有 Guard 限制執行者，換了另一個執行者，結果可能不同。模擬時沒有附帶 ETH：如執行者附帶 ETH，會增加 Safe 在這次調用中持有的資產。',
	ApprovalsAsApprovedHashes:
		'在模擬中，擁有人確認以 Safe 的 approved-hash 簽名（v = 1）提供；實際交易帶的是擁有人本身的簽名。Safe 的檢查對兩者一視同仁；檢查簽名字節的 Guard，在模擬中看到的字節會不同。',
	SafeExecDirect:
		'模擬時由 Safe 直接調用目標合約：msg.sender 是 Safe，與鏈上一樣；這裡 tx.origin 是 Safe，而不是實際的執行者。未有執行的部分：擁有人的簽名和門檻、Nonce 檢查、Guard 在調用前後的檢查，以及任何 Gas 退款（gasPrice）。Safe 本身的程式碼亦未有執行；調用按 Safe 1.3.0 和 1.4.1 的方式發出（依據其公開的源代碼）。',
	NewContractNotExamined:
		'其程式碼只顯示大小：程式碼會做什麼、是否與任何公開的源代碼相符，這裡未有檢查。',
	UserOpExecutionContext:
		'帳戶由 EntryPoint 調用（msg.sender 與實際操作相同），但這裡 tx.origin 是 EntryPoint 而不是 Bundler，而且未有套用 callGasLimit。',
	RunThroughEntryPoint:
		'按 Bundler 的方式發送：由模擬中代為提交的 Bundler（同時是受益方）以 handleOps 只提交這一個操作，所以 EntryPoint 的驗證（簽名、Nonce、預付款、代付服務）、執行和 postOp 都與鏈上一樣執行。這裡的 Gas 價格不含基本費用，所以支付的費用會不同；同一批中 Bundler 的其他操作未有執行。',
	RefusedThenRunDirectly:
		'EntryPoint 拒絕了這個操作（見「驗證」）：按原樣發送，它不會被執行，除非這裡失敗的是只有 Bundler 才會提供的東西。這裡顯示的是直接執行帳戶的調用，不經 validateUserOp、預付款或代付服務：即這次調用如果被執行會做什麼，而不是發送這個操作會發生什麼。',
	FailingOperationStillIncluded:
		'帳戶的調用回滾時，EntryPoint 仍會照樣處理這個操作，帳戶（或其代付服務）仍須支付費用；只有調用的效果會被還原。',
	// --- 以交易哈希或連結輸入的交易 ---
	RpcYours: '自訂 RPC（{host}）',
	RpcRelay: 'Elume 的中繼服務',
	RpcPublic: '公共 RPC {host}',
	NetworkById: '鏈{id}',
	LinkTestnet: '{host}屬於{network}，這是 Elume 未有支援的測試網。不會到其他網絡查詢其交易。',
	LinkUserOperation:
		'{host}連結的是一個 ERC-4337 用戶操作：其哈希不是交易哈希，而 Elume 暫時未支援查詢用戶操作。如要解讀載有這個操作的那批操作，請貼上該筆交易的哈希。',
	LinkSafeTransaction:
		'{host}連結的是一筆 Safe 交易：其哈希是 Safe 本身的哈希，並非鏈上交易，而 Elume 暫時未支援查詢這類哈希。請貼上簽署它的請求，或執行它的那筆交易的哈希。',
	LinkNetworkNotRun: '{host}指向鏈{chain}，Elume 未有支援這個網絡。',
	LinkNotATransaction:
		'{host}是 Elume 認識的區塊鏈瀏覽器，但這個頁面不是交易頁面：請貼上某一筆交易的連結（…/tx/0x…）或其哈希。',
	LinkHostUnknown: '連結所屬的網站{host}不是 Elume 認識的網站：不會按它判斷網絡。',
	LinkNamesNoNetwork: '連結（{host}）沒有指明網絡。',
	LinkUnknownNetwork: '連結（{host}）指明的網絡是{name}，Elume 不認識這個名稱：不會按它判斷網絡。',
	TxProbing:
		'正在透過 Elume 的中繼服務，在其支援的{n}個網絡上查詢交易{hash}（目前已有{answered}個回應）……',
	TxFetching: '正在{network}上查詢交易{hash}……',
	TxNotFound:
		'{rpc}回應：{network}上沒有哈希為{hash}的交易。它可能在其他網絡上、這個節點尚未收到、已被丟棄或取代（這只是某個交易池的看法，沒有節點會把它當作事實保存），或者根本不是交易哈希，而是用戶操作、Safe 交易、訊息或區塊的哈希。',
	TxNotFoundMaybeUserOperation:
		'{host}的交易頁面亦會按哈希顯示 ERC-4337 用戶操作：這可能是一個用戶操作的哈希，而 Elume 暫時未支援查詢用戶操作。',
	TxIsBlockHash: '這是{network}上區塊{block}的哈希，不是交易哈希。',
	TxNotOnRelay:
		'Elume 的中繼服務在其支援的{n}個網絡（{networks}）上都找不到這個哈希的交易。請選擇要查詢的網絡：會透過該網絡的 RPC 查詢。',
	TxRelayIncomplete:
		'Elume 的中繼服務支援的{n}個網絡中，有{answered}個作出回應，在這些網絡上都找不到這個哈希的交易；{unanswered}沒有回應。請選擇要查詢的網絡。',
	TxOnSeveral:
		'在{n}個網絡上都有這個哈希的交易：{networks}。同一個哈希確實可能出現在多個網絡上（沒有鏈 ID 的交易被重放；無密鑰部署）：請選擇要解讀哪一筆。',
	TxLookupFailed: '未能在{network}上讀取交易{hash}：{why}',
	TxNotRequestDeposit:
		'這是鏈從 L1 發來的存入交易（類型{kind}）：在這條鏈上沒有人簽署它，所以沒有請求可以解讀。只顯示其收據。',
	TxNotRequestSystem:
		'這是鏈本身產生的交易（類型{kind}）：沒有人簽署它，所以沒有請求可以解讀。只顯示其收據。',
	TxNotRequestTempo:
		'這是一筆 Tempo 交易（類型 0x76：一批調用，有自己的費用規則），Elume 暫時未能重建這種交易：只顯示其收據。',
	TxNotRequestUnknown: '這是一筆類型為{kind}的交易，Elume 不會重建這種類型：只顯示其收據。',
	TxNotRebuilt: '{rpc}傳回的這筆交易無法重建為請求：{why}',
	MinedSucceeded: '成功：在區塊{block}中，是{count}筆交易中的第{position}筆，時間為{time}。',
	MinedFailed:
		'失敗（回滾）：在區塊{block}中，是{count}筆交易中的第{position}筆，時間為{time}。回滾的交易除了發送方的 Nonce 和餘額（網絡費用）之外，不會改變任何東西。',
	MinedReceiptUnread:
		'在區塊{block}中，是{count}筆交易中的第{position}筆，時間為{time}；未能讀取其收據，所以未能確定它是否成功：{why}',
	MinedPending:
		'按{rpc}的回應，它尚未納入區塊（該節點的最新區塊是{head}）。這裡當作現在發送來解讀。',
	MinedFee: '已付網絡費用：{fee}（{gas} Gas，每 Gas {price}）。',
	MinedFeeL1: '已付網絡費用：{fee}（{gas} Gas，每 Gas {price}，另加 L1 數據費用{l1}）。',
	MinedConfirmations: '其後已有{n}個區塊（截至區塊{head}）。',
	MinedFrom: '交易及其收據，均按{rpc}的回應。',
	MinedSenderIsCoinbase: '按區塊頭，發送方{sender}亦是這個區塊的費用接收方（coinbase）。',
	MinedPre155: '簽署時沒有鏈 ID（EIP-155 之前）：在任何接受它的網絡上都有效；這裡是找到它的網絡。',
	MinedRebuilt:
		'下方的請求按{rpc}傳回的交易{hash}重建：其發送方、接收方、金額、數據、Gas 上限和 Nonce，以及（如有）存取列表、blob 哈希和委託授權。',
	MinedArbitrumGas:
		'重建的 Gas 上限是這筆交易的{limit}，減去收據所示用於 L1 數據的{l1} Gas：即執行實際可用的部分。',
	MinedBundle:
		'這筆交易是一批{n}個用戶操作（ERC-4337 handleOps）：下方解讀的是 Bundler 的調用。如要解讀其中一個操作，需要該操作本身的請求；暫時未支援按哈希查詢用戶操作。',
	MinedFeeNotIncluded: '重新執行的餘額變化不包括網絡費用：已付網絡費用以收據為準。',
	MinedFeeNotIncludedBlob:
		'重新執行的餘額變化不包括 Gas 費（已付網絡費用以收據為準），但包括模擬時收取的 blob 費用。',
	MinedLaterNotChecked:
		'這裡所示這筆交易留下的狀態，是在其上鏈前一刻的狀態上重新執行所得；目前是否仍然有效，這裡未有核對。',
	MomentBeforeApplied:
		'在這筆交易之前的狀態上重新執行：區塊{parent}之後的狀態，再計入區塊{block}中排在它之前的{n}筆交易（取自{rpc}對該區塊的追蹤數據）。',
	MomentBeforeFirst:
		'在這筆交易之前的狀態上重新執行，它是區塊{block}的第一筆交易：即區塊{parent}之後的狀態，之前沒有需要計入的交易。',
	MomentBeforeNotApplied:
		'按區塊{block}開始時的狀態重新執行，而不是這筆交易之前的狀態：該區塊中排在它之前的{n}筆交易所作的改變，未有計入（{why}）。',
	MomentBeforeUnread: '未能讀取這筆交易之前的狀態：{why}',
	MomentNow: '在最新狀態（區塊{block}）上重新執行，當作現在再發送同一個調用。',
	NowPreface:
		'這筆交易已經上鏈（區塊{block}；鏈上結果：{status}）。其 Nonce {nonce}已被使用，所以無法按原樣再次發送；這次執行不理會 Nonce，只執行其中的調用。成功過一次的調用，重複時可能會失敗：例如訂單已經成交、簽名或 Nonce 已經用過、期限或區塊時間已過。',
	NowPrefaceNext:
		'這筆交易已經上鏈（區塊{block}；鏈上結果：{status}）。其 Nonce {nonce}已被使用（發送方的下一個 Nonce 是{next}），所以無法按原樣再次發送；這次執行不理會 Nonce，只執行其中的調用。成功過一次的調用，重複時可能會失敗：例如訂單已經成交、簽名或 Nonce 已經用過、期限或區塊時間已過。',
	NowAuthorizations:
		'它的{n}項委託授權所簽的 Nonce 現已被使用：協議會略過這類委託授權，所以這次執行不會像原交易一樣套用它們。',
	MinedOriginal: '原交易在鏈上{status}（收據）。',
	RerunAgrees: '重新執行{status}，與這筆交易在鏈上的結果相同（收據）。',
	RerunNotReproduced:
		'鏈上結果是{chain}；這裡重新執行的結果是{run}：重新執行未能重現這筆交易，所以它所轉移的資產不會顯示為實際發生的情況。',
	RerunGasSame: 'Gas {gas}，與收據相同。',
	RerunGasDiffers:
		'Gas 不同：這裡是{run}，鏈上是{chain}。這裡的狀態或規則與鏈上並非完全相同，所以重新執行並不精確。',
	RerunGasNotCompared: '未有與收據比較 Gas：{why}。',
	NetworkByIdListed: '鏈{id}',
	ListNoEntriesForChain: '已載入，但沒有鏈{chain}的條目：在這條鏈上它沒有核對任何東西',
	DelegateScopeVenus:
		'在 Venus 中，獲授權的代理人可以代該帳戶借款，債務記在該帳戶名下，借出的資金付給代理人（borrowBehalf）；亦可以贖回該帳戶存入的資產，贖回所得付給代理人（redeemBehalf、redeemUnderlyingBehalf）：它能取走抵押品，把債務留給該帳戶（Venus 的市場合約程式碼會檢查 comptroller.approvedDelegates）。',
	GapRpcFailed: '{method}：{why}'
} satisfies Templates;
