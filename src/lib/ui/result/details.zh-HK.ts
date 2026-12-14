/**
 * 陳述的詳情（繁體中文（香港）範本，由 `details.ts` 以同一套與語言無關的程式碼選擇句式並填值）。`fixed` 按核心的
 * 標題，只在核心的英文原句與 `details.en.ts` 的 `fixed` 一致時使用。只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import type { DetailsText } from './details.ts';

export const DETAILS_ZH_HK = {
	sep: { list: '、', clause: '；', comma: '，', end: '。' },
	field: {
		Code: '程式碼',
		Nonce: 'Nonce',
		Balance: '原生代幣餘額',
		Name: '名稱',
		Creation: '建立',
		Age: '部署時間',
		Deployer: '部署者',
		Transactions: '交易數目',
		FirstTransaction: '首筆交易',
		Tokens: '持有代幣',
		ExplorerMark: '區塊鏈瀏覽器標記',
		GoPlus: 'GoPlus'
	},
	rawUnits: '代幣{token}的{n}個原始單位',
	channelToday: '（來源今天的回應）',
	profile: {
		delegated: '執行{delegate}的程式碼（EIP-7702 委託）',
		contract: '合約（{bytes}字節程式碼）',
		account: '在這個區塊沒有程式碼（是普通帳戶）',
		nonceContract: '{n}（合約的 Nonce 是這個合約建立過的合約數目加一）',
		nonceAccount: '已發送{n}筆交易',
		creationTx: '於交易{hash}',
		creationBlock: '區塊{block}',
		creationCalled: '一筆發往{address}的交易',
		age: '在區塊{block}之前{days}天（{blocks}個區塊）部署',
		deployer: '{address}發送了建立交易',
		transactionsAtLeast: '{n}筆或以上（只計 Blockscout 第一頁）',
		noFirstTransaction: '未有列出',
		firstTransaction:
			'{inBlock|true:區塊{block}中的|false:}交易{hash}{dated|true:（{time}）|false:}',
		noTokens: '沒有 ERC-20 代幣',
		moreTokens: '，還有更多',
		goplusSource: '（其 data_source：{sources}）',
		goplusNoFlag: 'GoPlus 的回應中，這個地址沒有任何標記欄位；GoPlus 只會標記它有紀錄的地址',
		goplusFlag: '{field}：{answer}',
		goplus: 'GoPlus 的回應：{flags}{source}',
		row: '{whose}{name}：{value}',
		gap: '{whose}{name}未知：{why}',
		deployerOf: '部署者{address}：'
	},
	refusal: {
		UsageLimit: '已達用量上限',
		MethodNotOffered: '不提供這個方法',
		StatePruned: '狀態已被修剪',
		AnswerTooLarge: '回應過大',
		Timeout: '逾時',
		Other: '拒絕了請求'
	},
	refusalOf: '{endpoint}：{refusal}',
	more: '{endpoint}回應{coded|true:（錯誤代碼{code}）|false:}（原文）：「{message}」',
	SignInUriHost:
		'訊息列明的網站是{domain}，但訊息的 URI {uri}位於{host}：簽署後，這次登入屬於{host}，而不是{domain}。',
	SignInResourceHosts: '除了訊息本身的網域{domain}，訊息亦准許存取{hosts}上的資源。',
	SignInNoExpiry: '訊息沒有列明到期時間（Expiration Time），所以這次登入沒有列明何時結束。',
	SignInLongExpiryFromBlock:
		'訊息沒有列明簽發時間（Issued At）；由讀取的區塊{block}{dated|true:（{time}）|false:}起計，訊息在{expires}到期：這次登入的有效期可長達一年或以上。',
	SignInLongExpiry: '簽發時間為{issued}，到期時間為{expires}：這次登入的有效期可長達一年或以上。',
	TypedDataOtherChain:
		'請求在結構化訊息以外列明的是鏈{request}；結構化訊息的簽名域列明的是鏈{domain}。無論錢包連接哪條鏈，簽名都會在鏈{domain}上核對。',
	PastDeadline:
		'{forToken|true:代幣{token}的|false:}截止時間{deadline}早於區塊{block}的時間（{blockTime}）。',
	DelegatecallTargets:
		'這批調用以 DELEGATECALL 調用{targets}：這些合約的程式碼會以 Safe 本身的身份執行，可以控制 Safe 的儲存內容和資產。',
	InitCode: '建立合約的初始化程式碼，共{bytes}字節。',
	NoDatabaseNameFits:
		'簽名數據庫為{selector}列出{n}個名稱，但沒有一個名稱的參數與調用數據的長度相符：未能識別這個函數。',
	ZoneWithoutCode: '訂單的 zone {zone}在區塊{block}沒有程式碼。',
	ZoneSeaport11:
		'{head}按 Seaport 1.1 公開的程式碼，受限訂單除了掛單方和 zone 本身，任何成交方都須經 zone 同意；沒有程式碼的帳戶不會同意任何一方，所以只有掛單方，或持有 zone 私鑰的人，才能成交這筆訂單（直至這個地址部署了程式碼）。',
	ZoneSeaport:
		'{head}按 Seaport {version}公開的程式碼，受限訂單的每次成交，只要不是由 zone 自己發送，都須經 zone 同意，掛單方亦不例外；沒有程式碼的帳戶不會同意任何一方，所以只有持有 zone 私鑰、以 zone 身份發送的人，才能成交這筆訂單（直至這個地址部署了程式碼）。',
	AllowanceAtBlock:
		'在區塊{block}，{spender}對代幣{token}的授權額度是{amount}個原始單位{expires|true:，{time}到期|false:}。',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: '來源的回應是今天的；Elume 讀取的是指定的區塊。',
		BothNow: '兩者都是現時的讀數。',
		Unknown: ''
	},
	proxyNone: '沒有',
	ProxyReadingsDisagree:
		'{channel}表示這個合約是{kind}，實現合約為{implementations}；Elume 讀到的是{own}{atBlock|true:（區塊{block}）|false:}。{when}',
	earlierWhat: '（{accounts}個帳戶、{slots}個儲存槽）',
	EarlierApplied: '區塊{block}中排在這筆交易之前的{n}筆交易已經套用{what}。',
	EarlierNotApplied:
		'區塊{block}中排在這筆交易之前的{n}筆交易未有套用。{why|refused:{refused}|node:節點的回應（原文）：「{node}」|other:}',
	AuthorizationAllChains:
		'這項委託授權的 chainId 是 0：在每條鏈上都有效，在任何一條鏈上都會把帳戶委託給{delegate}的程式碼。',
	nonceAt: '（區塊{block}）',
	nonceOnChain: '這是鏈{chain}上的情況；這項委託授權在每條鏈上都有效，在其他鏈上情況可能不同。',
	nonceStanding: {
		AlreadyUsed:
			'這項委託授權的 Nonce 是{signed}；帳戶的 Nonce{atBlock|true:{at}|false: }是{current}：已經用過，不會生效。',
		UsableNow:
			'這項委託授權的 Nonce 是{signed}，與帳戶的 Nonce{atBlock|true:{at}|false: }相同：現在由其他人發送即可生效。',
		UsableInOwnTransaction:
			'這項委託授權的 Nonce 是{signed}，比帳戶的 Nonce{at} {current}大一：可以在這個帳戶自己發送的交易中生效。',
		LaterNonce:
			'這項委託授權的 Nonce 是{signed}，比帳戶的 Nonce{at} {current}大不止一：要等之前的 Nonce 都用過才可以生效。',
		NotDetermined:
			'這項委託授權的 Nonce 是{signed}；帳戶的 Nonce 未能確定（不知道簽署人是誰，或未有讀取帳戶的 Nonce），所以無法確定這項委託授權能否生效。'
	},
	DelegationAssumed: '這項請求按帳戶執行{delegate}的程式碼來解讀（這是假設，並非讀取所得）。',
	OtherEvents: '有{n}條日誌不是標準代幣事件，本頁沒有顯示這些日誌可能記錄的內容。',
	RegistryUnread: '未能讀取 ERC-7730 註冊表（{reason}）：本頁沒有任何內容是按描述檔案顯示的。',
	envOwnHeader: '區塊的時間、coinbase 和隨機數都取自這個區塊本身的區塊頭',
	envShifted: '區塊的時間（+{seconds}秒）、coinbase 和隨機數取自讀取狀態的那個區塊',
	envEthereums: '（以太坊的規則；鏈{chain}本身的規則可能不同）',
	RunEnvironment:
		'模擬不收取 Gas 費（GASPRICE 和 BASEFEE 讀作 0），但實際發送時仍須支付 Gas 費；不檢查發送方帳戶的 Nonce；{header}。規則：{rules}{other}。',
	ordersNamed: '；對委託程式碼列出的{n}個地址亦然',
	OrdersRefused:
		'遭拒絕：以一個並非該帳戶本身的地址透過{tried}要求帳戶轉出 1 wei，帳戶沒有照做{named}（這是探測結果；未有嘗試其他函數或調用方）。',
	Precompile:
		'{address}是預編譯合約{name}：這個地址執行的是鏈本身內置的程式碼，不能在這個地址部署其他程式碼，轉給這個地址的資產亦無法取回。',
	NoCodeAt: '{role}{address}在區塊{block}沒有程式碼。',
	signerIsSender: '，即發送方',
	signerNotSender: '，並非發送方：簽署人委託的是這個帳戶，而不是發送方的帳戶',
	signerForm: {
		YParity: '',
		LegacyV: '（以舊式的 v = {v}給出，按奇偶位 v − 27 讀取）',
		HighS: '（簽名的 s 值在上半區：按原樣會被拒絕，把 s 換成對應的低位形式後就是有效簽名）'
	},
	AuthorizationSigner: '{signer}{who}{form}。',
	AuthorizationHighS:
		'委託授權{index}以 high-s 形式簽署。協議不接受原樣的 high-s 簽名（EIP-2），但任何持有這項委託授權的人都可以把 s 換成低位形式，換過之後就是{signer}的有效委託授權：委託仍可能隨之生效。{given|true:這筆交易附上的是原樣，所以這一項會被略過。|false:}',
	SafeSignsMessage:
		'執行後，Safe {safe}會把一則{bytes}字節的訊息（SafeMessage 哈希{hash}）標記為已簽署：此後 Safe 的 ERC-1271 檢查會接受這則訊息為 Safe 的簽名，毋須擁有人再次簽署。{mayBeHash|true:這則訊息正好 32 字節，可能是任何內容的哈希，所以無法從中看出 Safe 接受的是什麼。|false:}',
	TrailingBytes:
		'調用數據中，有{bytes}字節位於所有已顯示的參數之後：這個地址的程式碼可以讀取這些字節，本頁沒有顯示這些字節的內容。',
	DutchAuctionAt:
		'按區塊{block}的時間{dated|true:（{time}）|false:}計算為{now}；數額由{start}的{startAmount}變為{end}的{endAmount}{zero|true:，屆時為零|false:}。',
	DutchAuction:
		'對價項目{item}在{start}至{end}期間由{startAmount}降至{endAmount}{zero|true:：越接近結束時成交，成交方要付出的就越少，最終（幾乎）為零|false:}。',
	proceedsNone: '{@who|signer:你|observer:發送方}收不到任何款項',
	proceedsSome: '{@who|signer:你|observer:發送方}至少收到{amount}',
	proceedsEach: '至少{other}付給{recipient}，佔訂單以這種代幣支付總額的{share}（{mine}）',
	ProceedsMaterial: '{list}。',
	ProceedsFee:
		'{list}：不超過 1%，其餘付給{@who|signer:你|observer:發送方}，所以這是手續費，而不是分走這筆訂單所得款項的一部分。',
	SignerDelegated: '{account}{atBlock|true:在區塊{block}|false:}執行{delegate}的程式碼。',
	readHash: '（{hash}）',
	readChain: '，鏈{chain}',
	ReadAtFirst:
		'區塊{block}{h}{chain}，即交易{tx}所在區塊的上一個區塊：模擬由這個狀態開始（這筆交易是所在區塊的第一筆）。',
	ReadAtApplied:
		'緊接交易{tx}之前（區塊{next}中的第{position:nth}筆）{chain}：區塊{block}之後的狀態，並已套用同一區塊中排在這筆交易之前的交易。',
	ReadAtNotApplied:
		'區塊{block}之後的狀態{h}{chain}，並非緊接交易{tx}之前（區塊{next}中的第{position:nth}筆）：同一區塊中排在這筆交易之前的{indexed|true:{index}筆|false:}交易未有套用。',
	ReadAt: '區塊{block}{h}{chain}{latest|true:，即開始檢查時的最新區塊|false:}',
	channel: {
		SaysVerified: '表示已驗證{said|true:（{text}）|false:}',
		NotVerified: '未驗證',
		NoAnswer: '沒有可用的回應{said|true:（{text}）|false:}',
		NotForThisChain: '不涵蓋這條鏈',
		NotAsked: '未有查詢'
	},
	channelOf: '{channel}：{what}',
	SourcesFound: '{channel}上的{contract}，{language}，編譯器{compiler}{today}',
	calledWhose: { implementation: '實現合約', contract: '合約' },
	channelUnnamed: '來源',
	CalledReproduced: '{signature}（按{whose}經 Elume 重現的 ABI 計算哈希）',
	CalledFunction:
		'{signature}，來自{whose}的 ABI。這個簽名的哈希確實是{selector}，但這份 ABI 只是{channel}的說法，未經 Elume 重現。',
	DecodedReproduced:
		'Elume 以源代碼的 ABI 解碼；Elume 已用這些源代碼重現鏈上的程式碼（名稱來自這些源代碼）',
	Decoded:
		'Elume 以{channel}提供的 ABI 解碼，這份 ABI 未經 Elume 重現：參數的類型和名稱是{channel}的說法。',
	fixed: {
		'No verified sources': '已回應的來源都沒有這段程式碼的源代碼，所以無法讀出這段程式碼的作用。',
		'What a simulation cannot promise':
			'請求納入區塊之前，鏈上狀態可能改變（餘額、價格、授權額度，或其他交易先執行），所以即使上面每個數字對模擬所用的狀態都準確，結果仍可能不同。',
		"Events are the tokens' own account":
			'代幣事件由代幣合約自行決定發出；balanceOf()、symbol() 和 decimals() 的回應亦出自代幣合約自己的程式碼：合約可以發出或回應任何內容。原生代幣的變化則來自模擬狀態本身。',
		'Upgradeable proxy':
			'代理合約中儲存了實際執行的程式碼（實現合約）的地址，所以控制代理合約的人可以隨時把它指向其他程式碼。以下描述的是目前的狀況。',
		'Delegates the account (EIP-7702)':
			'這筆交易附有 EIP-7702 委託授權：協議套用的每一項，都會把簽署人帳戶的程式碼設為所列的合約，之後由這個合約控制該帳戶持有的一切。每一項是否套用，會在旁邊列明。',
		'What the signed authorization does':
			'簽署之後，這組數據就是一項許可：任何持有這組數據的人都可以把它放進一筆 EIP-7702 交易（類型 4），由任何帳戶發送；協議隨即把簽署人帳戶的程式碼設為獲委託方的程式碼，由這段程式碼控制帳戶持有的一切，直至另一項委託授權取代它。',
		'Transaction type: not stated': '沒有列明交易類型，亦沒有任何類型專屬的欄位：由錢包決定。',
		'Names shown for addresses':
			'代幣的名稱和符號來自代幣合約本身，ENS 名稱則來自反向紀錄並經正向核對：合約可以給自己取任何名字。每個名稱旁都會顯示地址。',
		'What the items are worth':
			'Elume 無法得知價格：請自行比較這筆訂單付出的資產與掛單方收回的資產。',
		'Who the spender is': 'Elume 沒有檢查獲授權方是已知合約，還是某人的帳戶。',
		'What accepts this signature':
			'訊息簽名由收到簽名的程式碼或服務核對；請求沒有說明是哪一方，所以未能確定對方會把這個簽名當作什麼來接受。',
		'Where this signature is used':
			'除非訊息文字本身寫明，否則訊息簽名不會與任何網站、合約或鏈綁定；單憑請求未能確定這個簽名會在哪裡使用。',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'第一行符合登入訊息的格式。訊息列明的網域未有與要求簽名的網站核對，訊息其餘部分亦未有解析。'
	}
} satisfies DetailsText;
